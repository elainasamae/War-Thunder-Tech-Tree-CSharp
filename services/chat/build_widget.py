"""Build the standalone widget using the same SVGs as the tech tree."""
import base64
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[1]
widget = (here / "widget.js").read_text("utf-8")
for unit in ("rp", "sl"):
    icon = (root / "src" / "tree" / f"cost-{unit}.svg").read_bytes()
    token = f"__COST_{unit.upper()}__"
    if widget.count(token) != 1:
        raise ValueError(f"Expected one {token} marker in widget.js")
    widget = widget.replace(token, base64.b64encode(icon).decode("ascii"))
target = root / "artifacts" / "chat" / "wtwiki-chat.js"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_bytes(widget.encode("utf-8"))
print(target)
