from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True)
 page=c.new_page(); errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 page.goto(environ.get('AMC_SMOKE_URL','http://127.0.0.1:8765/'))
 def form(n):return page.locator(f'form[data-form="{n}"]')
 def fill(f,n,x):f.locator(f'[name="{n}"]').fill(x)
 def submit(f):f.locator('button.p').first.click()
 def nav(n):page.locator(f'nav [data-view="{n}"]').click()
 f=form('setup'); assert f.locator('[name="cur"]').input_value()=='AED'
 password='Example correct horse 83!'
 fill(f,'pass',password);fill(f,'pass2',password);submit(f)
 page.locator('h2',has_text='Save your recovery code').wait_for()
 form('ack').locator('input').check();submit(form('ack'));page.get_by_text('Vault created.',exact=False).wait_for()
 nav('clients');f=form('client');fill(f,'name','Sample client');fill(f,'fare','120');submit(f);page.get_by_text('Client added: Sample client').wait_for()
 nav('dashboard');page.locator('[data-act="new"][data-type="fare"]').click();f=form('entry');fill(f,'desc','Test trip');submit(f);page.get_by_text('Saved fare:',exact=False).wait_for()
 nav('dashboard');page.locator('[data-act="new"][data-type="receipt"]').click();f=form('entry');fill(f,'amount','60');submit(f);page.get_by_text('Saved receipt:',exact=False).wait_for()
 nav('taxi');f=form('driver');fill(f,'name','Sample driver');submit(f);page.get_by_text('Driver added',exact=True).wait_for()
 f=form('vehicle');fill(f,'plate','D 12345');fill(f,'model','Sedan');submit(f);page.get_by_text('Vehicle added',exact=True).wait_for()
 f=form('taxi');f.locator('[name="vehicle"]').select_option(index=1);f.locator('[name="driver"]').select_option(index=1);fill(f,'amount','360');fill(f,'share','60');submit(f);page.get_by_text('Taxi revenue saved:',exact=False).wait_for()
 nav('reports'); page.locator('.cashbook').wait_for();assert '60.00' in page.locator('.cashbook').inner_text()
 page.locator('[data-act="paper"][data-doc="statement"]').click();page.locator('#paper-frame').wait_for();page.frame_locator('#paper-frame').locator('body').wait_for();assert 'Sample client'.upper() in page.frame_locator('#paper-frame').locator('body').inner_text().upper()
 with page.expect_download() as d: page.locator('#paper-save').click()
 html=Path('/tmp/amc-smoke-statement.html');d.value.save_as(html);page.locator('#paper-close').click()
 with page.expect_download() as d:page.locator('[data-act="sheet"][data-doc="statement"]').click()
 d.value.save_as('/tmp/amc-smoke-statement.xlsx')
 nav('settings');f=form('verify');f.locator('input[type=file]').set_input_files(str(html));submit(f);page.get_by_text('Verified.',exact=False).first.wait_for()
 f=form('backup');fill(f,'pass',password)
 with page.expect_download() as d:submit(f)
 assert d.value.suggested_filename.endswith('.amclogs');d.value.save_as('/tmp/amc-smoke-backup.amclogs')
 page.locator('#lockBtn').click();f=form('unlock');fill(f,'pass',password);submit(f);page.locator('nav').wait_for()
 # Service worker first activation + actual offline reload.
 page.evaluate("navigator.serviceWorker.ready");page.wait_for_function('!!navigator.serviceWorker.controller')
 c.set_offline(True);page.reload(wait_until='load');page.locator('form[data-form=unlock]').wait_for();f=form('unlock');fill(f,'pass',password);submit(f);page.locator('nav').wait_for()
 nav('reports');assert 'Sample client'.upper() in page.locator('.cashbook').inner_text().upper()
 c.set_offline(False)
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 if environ.get('AMC_SCREENSHOTS'):
  page.set_viewport_size({'width':720,'height':1280})
  page.screenshot(path='screenshots/narrow.png')
  page.set_viewport_size({'width':1280,'height':720})
  page.screenshot(path='screenshots/wide.png')
 # Verify an actual restore and pre-restore rollback using a synthetic backup.
 nav('settings');f=form('restore');f.locator('input[type=file]').set_input_files('/tmp/amc-smoke-backup.amclogs')
 fill(f,'pass',password);f.locator('input[type=checkbox]').check();submit(f)
 page.get_by_text('Backup restored.',exact=False).wait_for()
 page.locator('[data-act="revert-restore"]').click();page.get_by_text('The books from before the last restore are back.').wait_for()
 # The rename must not prevent users from importing backups with earlier extensions.
 for ext in ('amblogs','astlogs'):
  legacy=Path('/tmp/amc-smoke-backup.'+ext);legacy.write_bytes(Path('/tmp/amc-smoke-backup.amclogs').read_bytes())
  f=form('restore');f.locator('input[type=file]').set_input_files(str(legacy))
  fill(f,'pass',password);f.locator('input[type=checkbox]').check();submit(f)
  page.get_by_text('Backup restored.',exact=False).wait_for()
  page.locator('[data-act="revert-restore"]').click();page.get_by_text('The books from before the last restore are back.').wait_for()

 print('PASS: Setup, lock/unlock, clients, fare/payment, fleet driver/vehicle/revenue, A4 preview, Excel, signature, backup/restore, rollback, offline reload, mobile width.')
 print('Page errors:',errors)
 assert not errors
 b.close()
