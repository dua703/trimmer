This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Module 4 — AI Face Analysis

The authenticated `/face-analysis` page accepts a JPEG, PNG, or WebP photo upload or a live camera capture. The Python AI service uses MediaPipe Face Mesh landmarks to estimate one of six face shapes from facial proportions. The uploaded image is processed in memory and is not stored; only the detected shape and analysis date are saved to the user's grooming profile. The result is a cosmetic estimate, not a validated diagnosis.

Install the AI service dependencies from `trimmer-ai/requirements.txt` and start it with `python app.py` from the `trimmer-ai` directory. The backend forwards consented image data to the configured AI service and persists only the result.

## AI Hairstyle & Beard Recommendations

The authenticated Style Studio in `/assessment` uses the existing face-shape result when available, so it does not ask for a second face-shape scan. Otherwise, the same consented photo is used for face-shape, hair-texture, and beard-presence inference. Photos are processed in memory and are not saved. Hair length/density and beard density/growth pattern can optionally be selected by the user because the configured models do not infer those traits; recommendations can be generated without them and omit unknown traits from compatibility scores.

Recommendations are ranked with a transparent compatibility score based on the available face shape and selected/detected traits. It is not a model confidence score. Results, model estimates, and user traits are stored in MongoDB; favorites and consultation requests are private to the signed-in user.

For expert consultation, configure `EXPERT_EMAIL`, `EXPERT_PORTAL_TOKEN` (at least 32 characters), SMTP credentials, and the optional `CONSULTATION_FEE_AMOUNT`, `CONSULTATION_FEE_CURRENCY`, and `CONSULTATION_PAYMENT_OPTIONS` in `backend/.env`. The token protects the separate `/expert/consultations` response portal. Payment methods are informational; this app does not collect payments. Leave the expert email/token unset to disable consultation requests.

The locally served hairstyle/beard reference photography in `public/styles/` is from Unsplash and is used under the Unsplash License.
