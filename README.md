# Urban Culture GST Node.js Server

This project is a modern, standalone Node.js implementation of the Automated GST Invoicing System. It has been refactored from Firebase Cloud Functions to a standard Express.js server using ECMAScript Modules (ESM) and a real-time Firestore listener.

## Features
- **Standalone Node.js Server**: Built with Express.js for maximum flexibility.
- **Real-time Firestore Listener**: Automatically triggers GST calculation when a booking's status is updated to `finished`.
- **ESM Support**: Uses modern `import/export` syntax in plain JavaScript.
- **REST API Support**: Includes endpoints for health checks and manual GST generation.
- **Integrated GST Logic**: Separates tax into IGST and CGST/SGST based on consumer location.

## Project Structure
- `src/server.js`: Main entry point containing the Express server and Firestore listener.
- `src/gstService.js`: Core service for tax calculation and SETU GSP integration.
- `.env`: Environment configuration for API keys and business details.
- `package.json`: Main project configuration with modern scripts.

## Prerequisites
- **Node.js 20+** (v18.19.0+ required for ESM and --watch flag).
- **Google Cloud Platform Project** with Firestore enabled.
- **Firebase Emulator Suite** (optional for local testing).

## Getting Started

### 1. Installation
Install the project dependencies from the root directory:
```bash
npm install
```

### 2. Configuration
Ensure you have a `.env` file in the root with your SETU credentials and business details:
```env
SETU_CLIENT_ID=your_id
SETU_CLIENT_SECRET=your_secret
BUSINESS_STATE=Maharashtra
DEFAULT_GST_RATE=18
```

### 3. Local Development (Emulated)
To test locally using the Firebase Firestore Emulator:

1.  **Start the Emulator**:
    ```bash
    npm run emulator
    ```
2.  **Start the Node Server** (automatically connects to the emulator):
    ```bash
    npm run dev:emulate
    ```

### 4. Production Run
To start the server in a production environment:
```bash
npm start
```

## API Endpoints
- **GET `/health`**: Check server status.
- **POST `/api/v1/gst/generate/:bookingId`**: Manually trigger GST invoicing for a specific document.

---

*Note: The legacy `functions/` directory has been deprecated in favor of this standard Node.js implementation.*
