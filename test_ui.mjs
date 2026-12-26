import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import path from 'node:path'
const target = process.argv[2] || '.'
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page = await browser.newPage({viewport:{width:1376,height:830}})
  page.setDefaultTimeout(10000)
  const problems=[]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('console',m=>{if(m.type()==='error')console.log(m.text())})
  await page.goto(process.argv[3] || 'http://127.0.0.1:8765/')
  await page.locator('.status').getByText('مدل معتبر').waitFor()
  await page.locator('canvas').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  console.log(await page.locator('footer').innerText())
  await page.screenshot({path:path.join(target,'preview.png')})
  await page.getByLabel('قطر خارجی').fill('90')
  await page.locator('.error').waitFor()
  assert.equal(await page.getByText('STEP').isDisabled(),true)
  await page.getByLabel('قطر خارجی').fill('180')
  await page.locator('.status').getByText('مدل معتبر').waitFor()
  for (const ext of ['STEP','STL']){
    const evt=page.waitForEvent('download')
    await page.getByText(ext,{exact:true}).click()
    const dl=await evt
    assert.match(dl.suggestedFilename(),/180mm-8H/)
    console.log(dl.suggestedFilename(),(await stat(await dl.path())).size)
  }
  const projectDownload=page.waitForEvent('download')
  await page.getByTitle('ذخیره پروژه (Ctrl+S)').click()
  const project=await projectDownload
  assert.match(project.suggestedFilename(),/180mm-8H\.forge$/)
  await page.getByTitle('جدید (Ctrl+N)').click()
  await page.locator('footer').getByText(/160/).waitFor()
  await page.locator('input[type=file]').setInputFiles(await project.path())
  await page.locator('footer').getByText(/180/).waitFor()
  await page.keyboard.press('Control+z')
  await page.locator('footer').getByText(/160/).waitFor()
  await page.keyboard.press('Control+y')
  await page.locator('footer').getByText(/180/).waitFor()
  await page.getByLabel('الگوی پایه').selectOption({index:2})
  await page.getByText('بالا',{exact:true}).click()
  await page.getByTitle('نمای مش').click()
  await page.getByTitle('شبکه').click()
  await page.locator('footer').getByText(/260/).waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:path.join(target,'small.png'),fullPage:true})
  assert.equal(await page.locator('.notice').count(),0)
  assert.deepEqual(problems,[])
  console.log('UI OK')
} finally {await browser.close()}
