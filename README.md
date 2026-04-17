# StenoMaster

A stenography/typing practice application for students and teachers.

## Tech Stack

- **Runtime:** Node.js v20.20.2
- **Package Manager:** npm v10.8.2
- **Framework:** Next.js 15.5.3
- **Language:** TypeScript 5.8.3
- **UI Library:** React 19.0.0
- **Styling:** Tailwind CSS 4.1.8, PostCSS

### Dependencies

- **Database:** MongoDB (mongoose 8.16.0), Firebase Admin 13.4.0
- **Authentication:** bcrypt 6.0.0
- **Forms:** React Hook Form 7.57.0, Zod 3.25.67, @hookform/resolvers 5.1.1
- **UI Components:** Radix UI (multiple packages), shadcn/ui components
- **Utilities:** date-fns, moment, clsx, tailwind-merge, uuid
- **Charts:** Recharts 2.15.3
- **Image Storage:** Cloudinary 2.7.0

### Dev Dependencies

- TypeScript 5.8.3
- ESLint 9
- Tailwind CSS 4.1.8
- PostCSS 8.5.4
- ts-node 10.9.2

## Installation

```bash
npm install
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Runtime Requirements

- Node.js 20.x or higher
- MongoDB database (connection string required via environment variable)
- Firebase project (credentials required via environment variable)
- Cloudinary account (for image uploads)

## Build Status

- Build: Passing
- Lint: Available via `npm run lint`