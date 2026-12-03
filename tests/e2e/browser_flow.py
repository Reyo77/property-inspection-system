# Test media: ffmpeg -f lavfi -i testsrc=size=640x360:rate=24 -f lavfi -i sine -t 25 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest /tmp/e2e/walk25.mp4 (also a 6 s short6.mp4 and a stove.jpg)
import json, re, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = 'http://localhost:10777'
def state(): return json.load(urllib.request.urlopen('http://localhost:10778/__e2e/state'))
cookie = open('/tmp/e2e-cookie.txt').read().strip()
errors = []

def sign(page, canvas_sel):
    box = page.locator(canvas_sel).bounding_box()
    x, y = box['x'], box['y'] + box['height'] / 2
    page.mouse.move(x + 30, y); page.mouse.down()
    for i in range(1, 25): page.mouse.move(x + 30 + i * 9, y + (12 if i % 2 else -12), steps=2)
    page.mouse.up()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    # ---------------- admin creates a link
    admin = b.new_context(viewport={'width': 1200, 'height': 900})
    admin.add_cookies([{'name': 'pis_session', 'value': cookie, 'url': BASE}])
    a = admin.new_page(); a.on('pageerror', lambda e: errors.append('admin: ' + str(e)))
    a.goto(BASE + '/admin')
    a.get_by_role('button', name='+ New inspection link').click()
    a.get_by_label('Tenant name *').fill('Jean Tremblay')
    a.get_by_label('Tenant email').fill('jean@example.com')
    a.get_by_label('Apartment address (with unit) *').fill('1234 Rue Sainte-Catherine O, Apt 5, Montréal')
    a.get_by_role('button', name='Create link').click()
    expect(a.get_by_text('✓ Emailed to jean@example.com.')).to_be_visible()
    link = a.get_by_label('Tenant link').input_value()
    print('link', link[:40] + '…')
    a.screenshot(path='/tmp/e2e/shots/01-admin-link.png')

    # ---------------- tenant fills the form on a phone
    ten = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, permissions=['camera', 'microphone'], accept_downloads=True)
    t = ten.new_page(); t.on('pageerror', lambda e: errors.append('tenant: ' + str(e)))
    t.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    t.goto(link)
    expect(t.get_by_role('heading', name='Confirmation of Apartment Condition at Move-In')).to_be_visible()
    expect(t.get_by_label('Full name')).to_have_value('Jean Tremblay')
    t.screenshot(path='/tmp/e2e/shots/02-tenant-top.png')
    for key, cond in [('stove', 'Needs Maintenance'), ('fridge', 'Good'), ('dishwasher', 'Good'), ('washer', 'Good'), ('dryer', 'Good'), ('hvac', 'Good'), ('water_tank', 'Good'), ('dehumidifier', 'Not in unit (N/A)'), ('blinds', 'Good')]:
        t.locator(f'li[data-item="{key}"] label', has_text=cond).click()
    t.locator('li[data-item="stove"] textarea').fill('Back-left burner does not heat')
    t.locator('li[data-item="stove"] input[type=file]').set_input_files('/tmp/e2e/stove.jpg')
    expect(t.get_by_text('Saved')).to_be_visible(timeout=10000)
    # reload: answers come back
    t.reload()
    expect(t.get_by_text('We restored what you had already entered.')).to_be_visible()
    expect(t.locator('li[data-item="stove"] textarea')).to_have_value('Back-left burner does not heat')
    expect(t.locator('li[data-item="stove"]').get_by_text('✓ Uploaded')).to_be_visible(timeout=15000)
    # too-short video first
    t.locator('#step3 input[type=file][accept="video/*"]').set_input_files('/tmp/e2e/short6.mp4')
    expect(t.get_by_text(re.compile('Your video is 6 seconds long'))).to_be_visible(timeout=20000)
    expect(t.get_by_text('Upload the walkthrough video first.', exact=False)).not_to_be_visible()
    t.locator('#step3 li', has_text='Walkthrough video 1.mp4').get_by_role('button', name='Remove').click()
    t.locator('#step3 input[type=file][accept="video/*"]').set_input_files('/tmp/e2e/walk25.mp4')
    expect(t.locator('#step3').get_by_text(re.compile(r'✓ Uploaded .* 0:25'))).to_be_visible(timeout=20000)
    t.screenshot(path='/tmp/e2e/shots/03-tenant-video.png', full_page=True)
    # submit without signing: list of what is missing
    t.get_by_role('button', name='Sign and submit').click()
    expect(t.get_by_text('Before you can submit:')).to_be_visible()
    expect(t.locator('#missing')).to_contain_text('Tick the confirmation box')
    expect(t.locator('#missing')).to_contain_text('Sign in the signature box')
    t.get_by_label('I have read the statement above and confirm it is accurate.').check()
    sign(t, '#step4 canvas')
    expect(t.locator('#missing')).to_have_count(0)
    t.screenshot(path='/tmp/e2e/shots/04-tenant-sign.png', full_page=True)
    t.get_by_role('button', name='Sign and submit').click()
    expect(t.get_by_role('heading', name='Thank you, Jean!')).to_be_visible(timeout=30000)
    t.screenshot(path='/tmp/e2e/shots/05-tenant-done.png')
    with t.expect_download() as dl:
        t.get_by_role('button', name='Download your signed copy (PDF)').click()
    pdf_path = '/tmp/e2e/tenant.pdf'; dl.value.save_as(pdf_path)
    assert open(pdf_path, 'rb').read(5) == b'%PDF-', 'tenant pdf'
    # opening the link again shows "already signed"
    t.reload(); expect(t.get_by_role('heading', name='This inspection has already been signed.')).to_be_visible()

    s = state()
    print('files:', [f['name'] for f in s['files'] if not f['trashed']])
    print('mails:', [(m['to'], m['subject'], m['attachments']) for m in s['mails']])

    # ---------------- admin reviews and countersigns
    a.goto(BASE + '/admin')
    a.get_by_role('link', name=re.compile('Jean Tremblay')).first.click()
    expect(a.get_by_text('Back-left burner does not heat')).to_be_visible()
    a.screenshot(path='/tmp/e2e/shots/06-admin-detail.png', full_page=True)
    sign(a, 'section:has-text("Sign as landlord") canvas')
    a.get_by_role('button', name='Sign and send final copy').click()
    expect(a.get_by_text('Signed by both').first).to_be_visible(timeout=30000)
    a.screenshot(path='/tmp/e2e/shots/07-admin-signed.png', full_page=True)
    r = a.request.get(BASE + a.get_by_role('link', name='Download signed PDF').get_attribute('href'))
    assert r.status == 200 and r.body()[:5] == b'%PDF-', 'admin pdf'
    open('/tmp/e2e/final.pdf', 'wb').write(r.body())

    # ---------------- second tenant in French uses the in-form camera
    a.goto(BASE + '/admin')
    a.get_by_role('button', name='+ New inspection link').click()
    a.get_by_label('Tenant name *').fill('Priya Shah')
    a.get_by_label('Apartment address (with unit) *').fill('350 Boul. De Maisonneuve, Apt 2103')
    a.get_by_label('Form language').select_option('fr')
    a.get_by_role('button', name='Create link').click()
    link2 = a.get_by_label('Tenant link').input_value()
    assert link2.endswith('?lang=fr'), link2
    t2 = ten.new_page(); t2.on('pageerror', lambda e: errors.append('tenant2: ' + str(e)))
    t2.goto(link2)
    expect(t2.get_by_role('heading', name="Confirmation de l'état de l'appartement à l'emménagement")).to_be_visible()
    t2.get_by_role('button', name=re.compile('Filmer dans le formulaire')).click()
    t2.get_by_role('button', name="Commencer l'enregistrement").click()
    time.sleep(4)
    t2.screenshot(path='/tmp/e2e/shots/08-recorder.png')
    t2.get_by_role('button', name="Arrêter l'enregistrement").click()
    t2.get_by_role('button', name=re.compile('Utiliser cette vidéo')).click()
    expect(t2.get_by_text(re.compile('Votre vidéo dure [3-5] secondes'))).to_be_visible(timeout=20000)
    t2.screenshot(path='/tmp/e2e/shots/09-fr-recorded.png', full_page=True)

    # ---------------- link security
    bad = ten.new_page(); bad.goto(BASE + '/i/' + 'x' * 43)
    expect(bad.get_by_role('heading', name=re.compile('cannot be opened|ne peut pas'))).to_be_visible()
    out = b.new_context().new_page(); out.goto(BASE + '/admin')
    expect(out.get_by_role('link', name='Sign in with Google')).to_be_visible()
    b.close()

print('page errors:', errors or 'none')
