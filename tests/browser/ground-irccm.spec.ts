import {expect,test} from '@playwright/test';

test('FB-10A and FB-10 show infrared counter-countermeasures in the ground tree',async({page})=>{
  await page.route(/https:\/\/static\.encyclopedia\.warthunder\.com\//,route=>route.abort());
  await page.goto('/tree/');
  await page.getByRole('navigation',{name:'国家选择'}).getByRole('button',{name:/^中国 /}).click();
  await page.getByRole('textbox',{name:'搜索载具',exact:true}).fill('cn_pgz_625_fb10');
  await page.getByRole('button',{name:/查看 .* 详情/}).click();
  await page.getByRole('tab',{name:'弹药数据',exact:true}).click();
  for(const name of ['FB-10','FB-10A']) {
    const round=page.locator('.round-card').filter({has:page.locator('summary b').getByText(name,{exact:true})});
    if(!await round.locator('.round-body').isVisible())await round.locator('summary').click();
    const row=round.locator('.detail-rows > div').filter({hasText:'红外抗干扰'});
    await expect(row.locator('dd')).toHaveText('有');
  }
});
