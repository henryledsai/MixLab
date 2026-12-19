const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox']});
try {
const page=await browser.newPage();page.setDefaultTimeout(4000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,100))});
await page.goto('http://127.0.0.1:8044/');
const check=async()=>assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
console.log('rows checked',await page.evaluate(()=>{for (let r of DATA.rows) if(Math.abs(predict(r.slice(1,9))-r[10])>1e-7)throw Error('mismatch');return DATA.rows.length}));
for(const width of [1440,390,320,768,1200]){
 await page.setViewportSize({width,height:width===1200?630:960});await page.evaluate(()=>document.fonts.ready);await check();
 let css;await page.mouse.move(0,0);if(width===1200) css=await page.addStyleTag({content:'body{zoom:.72}.wrap{width:94%;max-width:1350px}.card{padding:18px}.field{margin-top:8px}.title{margin:18px 0}.hero{min-height:195px}footer{margin-top:12px}.curve{padding:14px 24px}'}); if([1440,390,1200].includes(width)) await page.screenshot({path:'reports/'+(width===1200?'cover':width)+'.png',fullPage:width!==1200});
 if(css) await css.evaluate(el=>el.remove());const score=()=>page.innerText('#score');
 const old=await score();await page.selectOption('#age','7');assert.notEqual(await score(),old);
 await page.fill('#n0','580');await page.press('#n0','Tab');assert(await page.locator('.alert').count());
 await page.click('#reset');assert.equal(await score(),old);
 await page.focus('#r0');await page.keyboard.press('ArrowRight');await page.click('#reset');
 await page.selectOption('#b','368');await page.selectOption('#a','77');
 await page.click('#lang');assert.equal(await score(),'32.57');
 await page.click('#audit');await check();
 if(width===1440)await page.screenshot({path:'reports/validation.png',fullPage:true});
 const [d]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);assert.equal(fs.readFileSync(await d.path(),'utf8').split('\n').length,196);
 await page.click('#lab');await page.click('#lang');await page.selectOption('#a','125');await page.selectOption('#b','117');
 console.log(width,'ok');
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
})();
