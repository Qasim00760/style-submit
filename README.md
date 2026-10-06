# Listing Assistant

Build a single-page app called "Shopify Listing Upload". It is the upload front end for an n8n workflow that turns product photos and a rough description into a live Shopify listing.

FORM FIELDS (all required):
- Brand (text input)
- Size category (select): value "mens" shown as "Men's", value "womens" shown as "Women's"
- Size (select): XS, S, M, L, XL, XXL
- Price (number input, min 0.01, step 0.01)
- Rough description (textarea)
- Photos (multiple image upload, accept image/*). After selecting, show a card for each photo with a thumbnail, the file name, and a label dropdown with exactly these options: front, back, side, detail, lifestyle. Every photo must have a label, and each label can be used only once. Validate this before submitting and show a clear inline error if not met. Allow removing a photo before submit.

SUBMISSION (very important, keep field names exactly as written):
Send the data as multipart/form-data with EXACTLY these field names:
brand, sizeCategory, size, price, description, photoCount,
photo_0, label_0, photo_1, label_1, ... (one photo_i file + one label_i text per photo, i starting at 0, in the order the photos are shown)
photoCount = number of photos as a string.
Trim text values. Do not rename, nest, or JSON-encode these fields.

SECURITY / BACKEND:
Do NOT call the n8n webhook directly from the browser. Enable Lovable Cloud and create a backend (edge) function, e.g. "submit-listing", that:
1. receives the multipart/form-data from the frontend,
2. forwards it unchanged (same field names, same files) as multipart/form-data via POST to the URL stored in the secret N8N_WEBHOOK_URL,
3. adds the header "X-Webhook-Secret" with the value of the secret N8N_WEBHOOK_SECRET (only if that secret is set),
4. returns success or the upstream error status/message to the frontend.
Store N8N_WEBHOOK_URL and N8N_WEBHOOK_SECRET as secrets, never in frontend code. The value for N8N_WEBHOOK_URL will be: https://n8n.srv1037863.hstgr.cloud/webhook/shopify-listing
Ask me to add both secrets.

UI / UX:
- Clean, simple, professional design, mobile friendly.
- Disable the submit button and show a loading state while sending.
- On success show a clear success message and reset the form.
- On failure show the error message and keep the entered data.
- No login, no database, no other pages or features.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://style-submit.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e657bcbc-e56e-4d17-b44e-edb77f097733).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
