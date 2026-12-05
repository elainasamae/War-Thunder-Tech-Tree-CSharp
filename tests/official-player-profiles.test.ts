import assert from 'node:assert/strict';
import test from 'node:test';
import { createOfficialPlayerProfiles, officialProfileUrl, parseOfficialPlayerProfile } from '../src/self-host/official-player-profiles';

// Identity-block structure verified on the official userinfo page, 2026-11-11.
const page = (nickname = 'popPower', clan = true) => `<html><body>
<div class="user-profile"><div class="user-profile__ava"><img src="https://avatars.warthunder.com/img/cardicon_24.png" alt="${nickname}"></div>
<ul class="user-profile__data-list"><li class="user-profile__data-nick">${nickname}<div class="user-profile__data-nick--banned" title="ignored"></div></li>
${clan ? '<li class="user-profile__data-clan"><a class="user-profile__data-link" href="/zh/community/claninfo/-%20TaHkucTbI%20-">=TaHku=</a></li>' : ''}
<li class="user-profile__data-item"></li><li class="user-profile__data-item">等级 100</li><li class="user-profile__data-regdate">注册日期 06.08.2025</li></ul></div></body></html>`;
const html = (value: string, status = 200) => new Response(value, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

test('reads only public profile fields, links and exact case identity', () => {
  const p = parseOfficialPlayerProfile(page(), 'popPower', '2026-11-11T00:00:00.000Z');
  assert.deepEqual(p, {
    nickname: 'popPower', avatarUrl: 'https://avatars.warthunder.com/img/cardicon_24.png', level: 100,
    squadron: { tag: '=TaHku=', name: '- TaHkucTbI -', url: 'https://warthunder.com/zh/community/claninfo/-%20TaHkucTbI%20-' },
    sourceUrl: 'https://warthunder.com/zh/community/userinfo/?nick=popPower', fetchedAt: '2026-11-11T00:00:00.000Z',
  });
  assert.equal(parseOfficialPlayerProfile(page(), 'poppower'), null, 'case-only accounts must not merge');
  assert.equal(parseOfficialPlayerProfile(page('OnTheRocks', false), 'OnTheRocks')?.squadron, null);
  const special = parseOfficialPlayerProfile(page('A&amp;B#1'), 'A&B#1');
  assert.equal(special?.nickname, 'A&B#1');
  assert.equal(special?.sourceUrl, 'https://warthunder.com/zh/community/userinfo/?nick=A%26B%231');
});

test('fails closed on changed identity/challenge markup and unsafe URLs', () => {
  for (const bad of ['<html>404</html>', '<script>'+page()+'</script>', page()+'<div class="CFcontent-token">challenge</div>', page().replace('user-profile__data-list','other')])
    assert.equal(parseOfficialPlayerProfile(bad, 'popPower'), null);
  for (const source of ['https://evil.test/a.png', 'https://avatars.warthunder.com.evil.test/img/x.png', 'https://avatars.warthunder.com/img/x.png?token=private', 'javascript:alert(1)'])
    assert.equal(parseOfficialPlayerProfile(page().replace('https://avatars.warthunder.com/img/cardicon_24.png',source), 'popPower')?.avatarUrl, null);
  assert.equal(parseOfficialPlayerProfile(page().replace('/zh/community/claninfo/-%20TaHkucTbI%20-', '//evil.test/clan'), 'popPower'), null);
  assert.equal(parseOfficialPlayerProfile(page().replace('等级 100','等级 999'), 'popPower')?.level, null);
  assert.equal(parseOfficialPlayerProfile(page(), '\n'), null);
});

test('public fetch excludes credentials, bounds input, and caches/coalesces exact-case requests', async () => {
  let calls = 0, now = 1000;
  const service = createOfficialPlayerProfiles({ now: () => now, fetcher: (async (input, init) => {
    calls++;
    const u = new URL(String(input));
    assert.equal(u.origin, 'https://warthunder.com');
    assert.equal(u.pathname, '/zh/community/userinfo/');
    assert.equal(init?.credentials, 'omit');
    assert.equal(init?.redirect, 'error');
    const h = new Headers(init?.headers);
    assert.equal(h.get('Cookie'), null); assert.equal(h.get('Authorization'), null);
    return html(page(u.searchParams.get('nick')!));
  }) as typeof fetch });
  const [a,b] = await Promise.all([service.lookup('popPower'),service.lookup('popPower')]);
  assert.deepEqual(a,b); assert.equal(calls,1);
  await service.lookup('popPower'); assert.equal(calls,1);
  await service.lookup('poppower'); assert.equal(calls,2);
  now += 3600_001;
  await service.lookup('popPower'); assert.equal(calls,3);
  assert.equal((await service.handler(new Request('https://site.test/api/player-profile?nickname='))).status,400);
  assert.equal((await service.handler(new Request('https://site.test/api/player-profile?nickname=x',{method:'POST'}))).status,405);
  assert.equal(officialProfileUrl('a&nick=b'), 'https://warthunder.com/zh/community/userinfo/?nick=a%26nick%3Db');
});

test('rejected, oversized and unavailable upstream never imply player nonexistence or leak HTML', async () => {
  for (const response of [() => html('private rejection page',403), () => html('not found',404), () => html('x'.repeat(1_000_001)), () => Response.json({secret:'no'}), () => {throw Error('token=private')}]) {
    let calls = 0;
    const service = createOfficialPlayerProfiles({fetcher:(async()=>{calls++;return response();}) as typeof fetch});
    const r = await service.handler(new Request('https://site.test/api/player-profile?nickname=popPower'));
    assert.equal(r.status,503);
    const b=await r.json();
    assert.deepEqual(b.status,'unavailable'); assert.equal(b.profile,null); assert.equal(b.exists,undefined);
    assert.ok(!JSON.stringify(b).includes('private'));
    await service.lookup('popPower'); assert.equal(calls,1,'negative cache');
  }
});

test('enrichment adds profile without asserting UID/ownership and keeps streams unchanged',async()=>{
  const service=createOfficialPlayerProfiles({fetcher:(async()=>html(page())) as typeof fetch});
  const input={nickname:'popPower',player:{id:null,nickname:'popPower',verified:false,exists:null,avatarUrl:null,squadron:{tag:'=Old=',name:'Old'}}};
  const enriched=await (await service.enrich(Response.json(input))).json();
  assert.equal(enriched.player.avatarUrl,'https://avatars.warthunder.com/img/cardicon_24.png');
  assert.equal(enriched.player.squadron.tag,'=TaHku=');
  assert.equal(enriched.player.id,null); assert.equal(enriched.player.verified,false);assert.equal(enriched.player.exists,null);
  const stream=new Response('{"type":"ping"}\n',{headers:{'Content-Type':'application/x-ndjson'}});
  assert.equal(await service.enrich(stream),stream);
  const failed=createOfficialPlayerProfiles({fetcher:(async()=>html('blocked',403)) as typeof fetch});
  const original=Response.json(input); assert.equal(await failed.enrich(original),original);
});
