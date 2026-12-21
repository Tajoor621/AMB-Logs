from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
from datetime import date, timedelta
from calendar import monthrange
import zipfile
import xml.etree.ElementTree as ET
import re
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
 fill(f,'setupCode','1234');fill(f,'pass',password);fill(f,'pass2',password);submit(f)
 page.locator('h2',has_text='Save your recovery code').wait_for()
 recovery=page.locator('.big.break').inner_text()
 with page.expect_download() as d:page.locator('[data-act="download-recovery"]').click()
 assert d.value.suggested_filename=='AMC-Logs-recovery-code.txt'
 assert Path(d.value.path()).read_text().strip()==recovery
 form('ack').locator('input').check();submit(form('ack'));page.get_by_text('Vault created.',exact=False).wait_for()
 nav('clients');f=form('client');fill(f,'name','Sample client');fill(f,'fare','120');submit(f);page.get_by_text('Client added: Sample client').wait_for()
 nav('dashboard');page.locator('[data-act="new"][data-type="fare"]').click();f=form('entry');fill(f,'desc','Test trip');fill(f,'pickup','Dubai Marina');fill(f,'dropoff','DXB Terminal 3');fill(f,'departure','23:20');fill(f,'arrival','00:15');submit(f)
 page.get_by_text('Drop-off must be on or after pickup.',exact=False).wait_for()
 f=form('entry');assert f.locator('[name="pickup"]').input_value()=='Dubai Marina'
 next_date=(date.fromisoformat(f.locator('[name="date"]').input_value())+timedelta(days=1)).isoformat()
 fill(f,'arrival_date',next_date);submit(f);page.get_by_text('Saved fare:',exact=False).wait_for()
 nav('ledger');page.locator('[data-act="entry-edit"]').first.click();f=form('entry-edit');fill(f,'dropoff','DXB Airport Terminal 3');submit(f);page.get_by_text('Entry corrected',exact=True).wait_for()
 nav('dashboard');page.locator('[data-act="new"][data-type="fare"]').click();f=form('entry');f.locator('[data-act="last-route"]').click()
 assert f.locator('[name="pickup"]').input_value()=='Dubai Marina'
 assert f.locator('[name="dropoff"]').input_value()=='DXB Airport Terminal 3'
 assert f.locator('[name="departure"]').input_value()=='' and f.locator('[name="arrival"]').input_value()==''
 nav('dashboard');page.locator('[data-act="new"][data-type="receipt"]').click();f=form('entry');fill(f,'amount','60');submit(f);page.get_by_text('Saved receipt:',exact=False).wait_for()
 nav('taxi');f=form('driver');fill(f,'name','Sample driver');submit(f);page.get_by_text('Driver added',exact=True).wait_for()
 f=form('vehicle');fill(f,'plate','D 12345');fill(f,'model','Sedan');submit(f);page.get_by_text('Vehicle added',exact=True).wait_for()
 f=form('taxi');f.locator('[name="vehicle"]').select_option(index=1);f.locator('[name="driver"]').select_option(index=1);fill(f,'amount','360');fill(f,'share','60');submit(f);page.get_by_text('Taxi revenue saved:',exact=False).wait_for()
 nav('clients');page.locator('[data-act="client-statement"]').first.click();page.locator('.cashbook').wait_for()
 assert '60.00' in page.locator('.cashbook').inner_text()
 assert '60.00 AED' in page.locator('.statement-due').inner_text()
 # Calendar navigation from a common anchor; all ranges are inclusive.
 today=date.fromisoformat(page.locator('#period-anchor').input_value())
 for kind,expected in [('daily',(today,today)),('weekly',(today-timedelta(days=today.weekday()),today+timedelta(days=6-today.weekday()))),('monthly',(today.replace(day=1),today.replace(day=monthrange(today.year,today.month)[1])) )]:
  page.locator('#statement-period').select_option(kind)
  assert str(expected[0]) in page.locator('.period-range').inner_text()
  assert str(expected[1]) in page.locator('.period-range').inner_text()
  assert '60.00 AED' in page.locator('.statement-due').inner_text()
  assert 'Dubai Marina' in page.locator('.cashbook').inner_text() and 'DXB Airport Terminal 3' in page.locator('.cashbook').inner_text()
  assert '23:20 to 00:15' in page.locator('.cashbook').inner_text() and next_date in page.locator('.cashbook').inner_text()
 page.locator('#statement-period').select_option('daily')
 page.locator('[data-act="period-prev"]').click();assert '0.00 AED' in page.locator('.statement-due').inner_text()
 page.locator('[data-act="period-today"]').click();assert '60.00 AED' in page.locator('.statement-due').inner_text()
 page.locator('#statement-period').select_option('monthly')
 page.locator('[data-act="paper"][data-doc="statement"]').click();page.locator('#paper-frame').wait_for();page.frame_locator('#paper-frame').locator('body').wait_for();assert 'Sample client'.upper() in page.frame_locator('#paper-frame').locator('body').inner_text().upper()
 assert page.frame_locator('#paper-frame').locator('.report-watermark.shaded img').count()==1
 assert 'Dubai Marina' in page.frame_locator('#paper-frame').locator('body').inner_text()
 with page.expect_download() as d: page.locator('#paper-save').click()
 html=Path('/tmp/amc-smoke-statement.html');base_name=Path(d.value.suggested_filename).stem;d.value.save_as(html);page.locator('#paper-close').click()
 files=[html]
 for fmt,ext in [('xlsx','xlsx'),('pdf','pdf'),('docx','docx')]:
  page.locator('#statement-format').select_option(fmt)
  with page.expect_download() as d:page.locator('[data-act="download-statement"]').click()
  assert d.value.suggested_filename.endswith('.'+ext)
  assert Path(d.value.suggested_filename).stem==base_name
  path=Path('/tmp/amc-smoke-statement.'+ext);d.value.save_as(path);files.append(path)
  page.get_by_text('statement downloaded.',exact=False).first.wait_for()
  if ext=='pdf':
   raw=path.read_bytes();assert raw.startswith(b'%PDF-1.7');assert re.search(rb'/Count [1-9]',raw);assert b'%%EOF' in raw;assert b'Dubai Marina' in raw and b'23:20 to 00:15' in raw
  else:
   with zipfile.ZipFile(path) as z:
    assert z.testzip() is None
    for name in z.namelist():
     if name.endswith(('.xml','.rels','.vml')): ET.fromstring(z.read(name))
    if ext=='docx':
     doc=z.read('word/document.xml').decode()
     assert 'Sample client' in doc and '120.00' in doc and '60.00' in doc and 'word/media/logo.jpg' in z.namelist()
     assert 'Dubai Marina' in doc and '23:20 to 00:15' in doc and next_date in doc
     assert 'word/media/watermark.jpg' in z.namelist() and 'behindDoc="1"' in z.read('word/header1.xml').decode()
    if ext=='xlsx':
     doc=z.read('xl/worksheets/sheet1.xml').decode()
     assert 'Dubai Marina' in doc and '23:20 to 00:15' in doc and next_date in doc
     assert 'xl/media/watermark.png' in z.namelist() and 'AMC-Logs shaded watermark' in z.read('xl/drawings/drawing1.xml').decode() and 'customXml/item1.xml' in z.namelist()
 # The app must offer the native file chooser when possible and download otherwise.
 page.evaluate("() => Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false})")
 page.locator('#statement-format').select_option('pdf')
 with page.expect_download() as d:page.locator('[data-act="share"][data-doc="statement"]').click()
 assert d.value.suggested_filename.endswith('.pdf')
 page.get_by_text('file was downloaded instead.',exact=False).wait_for()
 nav('settings')
 for path in files:
  f=form('verify');f.locator('input[type=file]').set_input_files(str(path));submit(f);page.get_by_text('Verified.',exact=False).first.wait_for()
  page.wait_for_function("() => document.querySelector('[data-form=verify] input').files.length === 0")
 f=form('backup');fill(f,'pass',password)
 with page.expect_download() as d:submit(f)
 assert d.value.suggested_filename.endswith('.amclogs');d.value.save_as('/tmp/amc-smoke-backup.amclogs')
 page.locator('#lockBtn').click();f=form('unlock');fill(f,'pass',password);submit(f);page.locator('nav').wait_for()
 # Service worker first activation + actual offline reload.
 page.evaluate("() => navigator.serviceWorker.ready");page.wait_for_function('() => !!navigator.serviceWorker.controller')
 c.set_offline(True);page.reload(wait_until='load');page.locator('form[data-form=unlock]').wait_for();f=form('unlock');fill(f,'pass',password);submit(f);page.locator('nav').wait_for()
 nav('reports');assert 'Sample client'.upper() in page.locator('.cashbook').inner_text().upper()
 assert 'DXB Airport Terminal 3' in page.locator('.cashbook').inner_text()
 nav('dashboard');page.locator('[data-act="new"][data-type="fare"]').click();f=form('entry');f.locator('[data-act="last-route"]').click();assert f.locator('[name="dropoff"]').input_value()=='DXB Airport Terminal 3'
 nav('reports')
 # PDF and native Word must also download from the cached offline app.
 for fmt in ('pdf','docx'):
  page.locator('#statement-format').select_option(fmt)
  with page.expect_download() as d:page.locator('[data-act="download-statement"]').click()
  assert d.value.suggested_filename.endswith('.'+fmt)
  page.get_by_text('statement downloaded.',exact=False).first.wait_for()
 c.set_offline(False)
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 if environ.get('AMC_SCREENSHOTS'):
  page.locator('#statement-format').select_option('pdf');page.locator('[data-act=period-today]').click();page.evaluate('() => window.scrollTo(0,0)')
  page.set_viewport_size({'width':720,'height':1280})
  page.screenshot(path='screenshots/narrow.png')
  page.set_viewport_size({'width':1280,'height':720});page.evaluate('() => window.scrollTo(0,0)')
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

 # Reset the passphrase locally, using only the generated recovery credential.
 def encrypted_books():
  return page.evaluate("""async () => {
   const db = await new Promise((resolve,reject) => {
    const r = indexedDB.open('ast-logs',1);
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
   });
   try {
    return await new Promise((resolve,reject) => {
     const r = db.transaction('kv').objectStore('kv').get('data');
     r.onsuccess = () => resolve(JSON.stringify(r.result)); r.onerror = () => reject(r.error);
    });
   } finally { db.close(); }
  }""")
 before=encrypted_books()
 page.locator('#lockBtn').click()
 next_password='Another synthetic test passphrase 78!'
 wrong=('1' if recovery[0]=='0' else '0')+recovery[1:]
 def reset_form(code,confirm):
  page.get_by_text('Forgot passphrase? Use recovery code',exact=True).click()
  f=form('recover-reset');fill(f,'code',code);fill(f,'pass',next_password);fill(f,'pass2',confirm);submit(f)
 reset_form(wrong,next_password)
 page.get_by_text('wrong recovery code',exact=True).wait_for()
 assert encrypted_books()==before
 reset_form(recovery,'Mismatched test passphrase')
 page.get_by_text('Passphrases do not match.',exact=True).wait_for()
 assert encrypted_books()==before
 reset_form(recovery,next_password)
 page.get_by_text('Passphrase reset. Unlock using your new passphrase.',exact=True).wait_for()
 assert encrypted_books()==before
 f=form('unlock');fill(f,'pass',password);submit(f)
 page.get_by_text('wrong passphrase',exact=True).wait_for()
 f=form('unlock');fill(f,'pass',next_password);submit(f);page.locator('nav').wait_for()
 nav('clients');page.locator('[data-act="client-statement"]').first.click()
 assert '60.00 AED' in page.locator('.statement-due').inner_text()
 assert encrypted_books()==before

 # Start fresh without credentials, preserving the old vault's exact ciphertext.
 # A second tab with the old DEK must be unable to write into the new vault.
 stale=c.new_page();stale.on('pageerror',lambda e:errors.append(str(e)))
 stale.goto(environ.get('AMC_SMOKE_URL','http://127.0.0.1:8765/'))
 sf=stale.locator('form[data-form="unlock"]');sf.locator('[name="pass"]').fill(next_password);sf.locator('button.p').click();stale.locator('nav').wait_for()
 page.locator('#lockBtn').click()
 page.get_by_text('No recovery code? Start fresh',exact=True).click()
 page.locator('[data-act="archive-vault"]').click()
 page.get_by_text('Old vault encrypted and preserved.',exact=False).wait_for()
 f=form('setup');fill(f,'setupCode','4321');fill(f,'pass',password);fill(f,'pass2',password);submit(f)
 page.get_by_text('Enter the initial setup code 1234.',exact=True).wait_for()
 f=form('setup');fill(f,'setupCode','1234');fill(f,'pass',password);fill(f,'pass2',password);submit(f)
 page.locator('h2',has_text='Save your recovery code').wait_for()
 form('ack').locator('input').check();submit(form('ack'));page.get_by_text('Vault created.',exact=False).wait_for()
 nav('clients');assert 'Sample client' not in page.locator('#app').inner_text()
 fresh=encrypted_books()
 assert fresh!=before
 stale.locator('nav [data-view="clients"]').click()
 sf=stale.locator('form[data-form="client"]');sf.locator('[name="name"]').fill('Stale tab must not write');sf.locator('[name="fare"]').fill('100');sf.locator('button.p').click()
 stale.get_by_text('The active vault changed in another tab. Reload before continuing.',exact=True).wait_for()
 assert encrypted_books()==fresh
 stale.close()
 page.locator('#lockBtn').click()
 f=form('unlock');fill(f,'pass','1234');submit(f);page.get_by_text('wrong passphrase',exact=True).wait_for()
 page.get_by_text('Switch encrypted vaults',exact=True).click()
 page.locator('[data-act="switch-archive"]').click();page.get_by_text('Archived vault selected.',exact=False).wait_for()
 assert encrypted_books()==before
 f=form('unlock');fill(f,'pass',next_password);submit(f);page.locator('nav').wait_for()
 nav('clients');page.locator('[data-act="client-statement"]').first.click()
 assert '60.00 AED' in page.locator('.statement-due').inner_text()
 page.locator('#lockBtn').click();page.get_by_text('Switch encrypted vaults',exact=True).click()
 page.locator('[data-act="switch-archive"]').click();page.get_by_text('Archived vault selected.',exact=False).wait_for()
 assert encrypted_books()==fresh
 f=form('unlock');fill(f,'pass',password);submit(f);page.locator('nav').wait_for()
 print('PASS: Initial 1234 setup code, private recovery-code download, preserved encrypted vault and round-trip switching, default code cannot unlock.')
 print('PASS: Recovery reset, encrypted books unchanged, incorrect recovery rejected, old passphrase rejected, new passphrase accepted.')
 print('PASS: Setup, lock/unlock, clients, fare/payment, fleet driver/vehicle/revenue, daily/weekly/monthly calendar navigation, A4 preview, PDF/Word/Excel exports, offline PDF/Word, signature, backup/restore, rollback, offline reload, mobile width.')
 print('Page errors:',errors)
 assert not errors
 b.close()
