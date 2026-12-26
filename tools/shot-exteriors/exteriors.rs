use anyhow::Result;
use serde_json::Value;
use std::{collections::BTreeSet, fs, path::Path};
use wt_unpack::{gltf, texlib::TextureLibrary, vehicle};
fn main() -> Result<()> {
    let argv: Vec<String> = std::env::args().collect();
    let root = Path::new(&argv[1]);
    let stage = Path::new(&argv[2]);
    let spec: Value = serde_json::from_slice(&fs::read(stage.join("job.json"))?)?;
    let aircraft = spec["aircraft"].as_bool().unwrap_or(false);
    let nodes_only = argv.get(3).map(String::as_str) == Some("--nodes-only");
    let tex = TextureLibrary::open(root)?;
    let lib = vehicle::Library::with_index(root, tex.index().clone())?;
    let raw = stage.join("raw");
    fs::create_dir_all(&raw)?;
    let mut textures = BTreeSet::new();
    for x in spec["extras"].as_array().unwrap() {
        textures.insert(x.as_str().unwrap().to_owned());
    }
    for (model, pack) in spec["packs"].as_object().unwrap() {
        let path = Path::new(pack.as_str().unwrap());
        let dir = stage.join("geometry").join(model);
        fs::create_dir_all(&dir)?;
        let result = (|| -> Result<()> {
            let mut v = if aircraft {
                lib.load_geometry(path, model, 1).or_else(|_| lib.load_geometry(path, model, 0))?
            } else {
                lib.load_geometry(path, model, 0)?
            };
            if aircraft {
                // Parked aircraft use the solid rotor blades and the intact exterior.
                v.meshes.retain(|m| {
                    let node = &v.nodes[m.node].name;
                    let material = &v.materials[m.material].name;
                    !node.contains("_dmg") && !node.starts_with("jet_flame") &&
                        !node.starts_with("prop02_") && !node.starts_with("prop03_") &&
                        !node.starts_with("prop_side") && !material.contains("propeller_side") &&
                        !material.contains("aces_weapon_fire")
                });
            }
            // A stock belt and its optional replacement can occupy the same wheels.
            if let Some(hidden) = spec["hiddenTracks"][model].as_array() {
                let nodes = &v.nodes;
                v.meshes.retain(|m| !hidden.iter().any(|n| n.as_str() == Some(nodes[m.node].name.as_str())));
            }
            if aircraft || nodes_only {
                let nodes: Vec<_> = v.nodes.iter().map(|n| (&n.name, n.parent)).collect();
                let parts: Vec<_> = v.meshes.iter().map(|m| (m.node, m.material, m.positions.len(), m.indices.len())).collect();
                fs::write(dir.join("node-map.json"), serde_json::to_vec(&(nodes, parts))?)?;
            }
            if nodes_only { return Ok(()); }
            gltf::write(&v, &dir)?;
            let defs = lib.external_materials(model)?;
            let used: BTreeSet<_> = v.meshes.iter().map(|m| m.material).collect();
            for i in used {
                for key in ["color", "normal", "ao", "camo"] {
                    if let Some(n) = defs[i][key].as_str() {
                        textures.insert(n.to_owned());
                    }
                }
            }
            fs::write(dir.join("materials.json"), serde_json::to_vec(&defs)?)?;
            Ok(())
        })();
        if let Err(e) = result {
            anyhow::bail!("MODEL {model}: {e:#}");
        }
    }
    if nodes_only { return Ok(()); }
    fs::write(
        stage.join("texture-list.json"),
        serde_json::to_vec(&textures)?,
    )?;
    for name in textures {
        if !name
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
        {
            eprintln!("unusual texture name {name}");
            continue;
        }
        let file = raw.join(format!("{name}.rgba"));
        if file.exists() {
            continue;
        }
        let max = if name.ends_with("_n") || name.ends_with("_ao") {
            512
        } else {
            1024
        };
        match tex.decode(&name, max) {
            Ok(Some(t)) => {
                let mut data = Vec::with_capacity(8 + t.rgba.len());
                data.extend(t.width.to_le_bytes());
                data.extend(t.height.to_le_bytes());
                data.extend(t.rgba);
                let tmp = file.with_extension("part");
                fs::write(&tmp, data)?;
                fs::rename(tmp, file)?;
            }
            Ok(None) => eprintln!("MISSING {name}"),
            Err(e) => eprintln!("TEXTURE {name}: {e:#}"),
        }
    }
    Ok(())
}
