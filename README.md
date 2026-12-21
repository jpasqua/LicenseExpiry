# License Expiration Lookup

A compact, embeddable Python WSGI app that looks up US radio license expiration dates through OpenCallbook. It requires Python 3.9 or newer and has no third-party Python dependencies. The built-in server is for local testing only.

## Run locally

```sh
python3 app.py
```

Open http://127.0.0.1:8000/. Set `PORT` to use another port. Run tests with `python3 -m unittest discover -s tests`. The `embed_expiry.html` page shows live embedding examples using the deployed URL; replace its iframe URLs with `http://127.0.0.1:8000/` to test a local server.

## Embed

```html
<iframe src="https://kr4ml.net/license-expiry/"
  title="License Expiration Lookup" width="100%" height="390"
  style="border: 0;"></iframe>
```

Replace the URL with the actual deployment URL. The host controls the frame size; allow additional height or scrolling on narrow screens. No host-side JavaScript is needed.

To prefill a call sign and start the lookup when the page loads, add the `callsign` query parameter to the page or iframe URL, for example `https://kr4ml.net/license-expiry/?callsign=KR4ML`. The visitor can still edit the field and perform another lookup.

The `background`, `text`, and `accent` parameters set widget colors using six hexadecimal digits without `#`, as in `?background=faf4e8&text=332d25&accent=87421f`. Invalid values are ignored. Choose colors with adequate contrast, including white button text on the accent and accent links on the background. Parameters can be combined with `callsign`.

The lookup shows the FCC expiration date, status and name, with an all-day calendar event 90 days before expiration for Google, Outlook, or an Apple-compatible `.ics` download for active, unexpired licenses. The event itself is the reminder; notification settings depend on your calendar. For expired amateur licenses, the app displays guidance based on the two-year grace period instead. The calculation uses the visitor's local date; verify eligibility with the FCC, particularly near the deadline or after a recent renewal. OpenCallbook updates its FCC data weekly; its anonymous API limit is shared by requests from the hosting server. The app does not maintain a database or store lookup history. Callsigns are sent to OpenCallbook; the hosting provider and OpenCallbook may keep operational logs.

## Namecheap Shared Hosting deployment

Use cPanel's **Setup Python App** and Passenger, with the application root outside the domain document root. The following is an example; substitute the actual domain, path and account name.

1. In cPanel **Domains**, configure the domain and DNS as needed.
2. In cPanel **Terminal**, clone the repository outside the document root:

   ```sh
   mkdir -p ~/python_apps
   cd ~/python_apps
   git clone https://github.com/jpasqua/LicenseExpiry.git kr4ml/license-expiry
   ```

   This creates `~/python_apps/kr4ml/license-expiry`. The repository must be available on GitHub before cloning. If the directory already exists and is not empty, preserve its contents; do not overwrite them. If cPanel has already created an application root, clone to a different unused directory (for example, use `kr4ml/license-expiry-source` as the final argument) and point the existing Python app's application root to that directory in Setup Python App. Preserve any cPanel-generated startup file separately and use the repository's `passenger_wsgi.py`.
3. Under **Software → Setup Python App**, create an app (or edit the existing app) using Python 3.9 or newer:

   | Setting | Example value |
   | --- | --- |
   | Application root | `python_apps/kr4ml/license-expiry` |
   | Application URL domain | `kr4ml.net` |
   | Application URL path | `/license-expiry` |
   | Application startup file | `passenger_wsgi.py` |
   | Application entry point | `application` |

   Use the public domain and keep the supplied `passenger_wsgi.py` in the application root. Preserve any cPanel-generated file separately.
4. No dependencies or database are required. The server needs outbound HTTPS access to `opencallbook.com`.
5. Save the settings and restart the app. Once HTTPS is available, test the public URL and the embedded view. Ensure server headers permit framing without conflicting `X-Frame-Options` or CSP `frame-ancestors` restrictions.
6. For a 500 error, check **Metrics → Errors** in cPanel. If lookups fail, check outbound HTTPS access and OpenCallbook availability.

### Updating the app

For a Git-based installation, run the following in cPanel **Terminal**, using the actual application root and branch name:

```sh
cd ~/python_apps/kr4ml/license-expiry
git status --short
git pull origin main
mkdir -p tmp
touch tmp/restart.txt
```

Check `git status` before pulling and preserve or reconcile any local changes first. The last command requests a Passenger restart on the next request; you can instead restart the app in Setup Python App. If files are uploaded instead of using Git, update them in the same application root and restart Passenger. Test the public page and iframe after updating. This project does not deploy or publish automatically.
