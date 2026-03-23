import express from 'express';
import cors from 'cors';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import 'dotenv/config';
import { GstService } from './gstService.js';

/**
 * Main Node.js Server for Urban Culture GST Automation
 */
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin (assuming default credentials via ADC or .env)
initializeApp({
  credential: applicationDefault()
});

const db = getFirestore();
const gstService = new GstService();

/**
 * Health check endpoint.
 */
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
});

/**
 * POST /api/v1/gst/generate/:bookingId
 * Endpoint for manual GST generation or manual retries.
 */
app.post('/api/v1/gst/generate/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  
  try {
    const bookingRef = db.collection('bookings').doc(bookingId);
    const doc = await bookingRef.get();
    
    if (!doc.exists) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const data = doc.data();
    await processGstInvoicing(bookingId, null, data);
    res.status(200).json({ status: 'success', message: `GST processing initiated for booking: ${bookingId}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Firestore Real-time Listener (replacing the onDocumentUpdated function trigger).
 * In a standard Node.js server, we listen for collection snapshots.
 */
const startFirestoreListener = () => {
  console.info('Starting Firestore Real-time Listener for bookings collection...');

  db.collection('bookings').onSnapshot((querySnapshot) => {
    querySnapshot.docChanges().forEach(async (change) => {
      if (change.type === 'modified') {
        const beforeData = change.doc.data(); // This is the 'after' data in onSnapshot
        // In onSnapshot, we don't naturally get the 'before' data like in Cloud Functions triggers.
        // We evaluate based on the current state.
        const currentData = change.doc.data();
        const bookingId = change.doc.id;

        // If status is finished and it hasn't been invoiced yet.
        if (currentData.status === 'finished' && !currentData.gstInvoiced && !currentData.gstProcessing) {
          console.info(`Status changed to finished for booking: ${bookingId}. Initiating automation...`);
          await processGstInvoicing(bookingId, null, currentData);
        }
      }
    });
  }, (error) => {
    console.error('Error in Firestore Real-time listener:', error);
  });
};

/**
 * Logic to process GST (extracted into a reusable function for listener & API).
 */
async function processGstInvoicing(bookingId, beforeData, afterData) {
  const { name, totalBookingAmount, customerState, customerGstin } = afterData;

  // Validate required fields
  if (totalBookingAmount === undefined || !customerState) {
    console.warn(`Insufficient booking data for ${bookingId}. Skipping GST calculation.`);
    return;
  }

  try {
    // Prevent race conditions and duplicate processing
    await db.collection('bookings').doc(bookingId).update({ 
      gstProcessing: true,
      gstError: FieldValue.delete() 
    });

    // 1. Calculate GST
    const gstComponents = gstService.calculateGst(totalBookingAmount, customerState, customerGstin);

    // 2. File via Setu GSP
    const filingResult = await gstService.fileGstInvoice(bookingId, name, gstComponents);

    // 3. Update Firestore with results
    await db.collection('bookings').doc(bookingId).update({
      gstInvoiced: true,
      gstInvoicedAt: FieldValue.serverTimestamp(),
      gstProcessing: false,
      gstDetails: {
        ...gstComponents,
        invoiceId: filingResult.invoiceId,
        filingStatus: filingResult.status,
        irn: filingResult.irn
      }
    });

    console.info(`Automated Node.js GST Invoicing successful for: ${bookingId}`);

  } catch (error) {
    console.error(`Error processing GST for: ${bookingId}`, error.message);
    await db.collection('bookings').doc(bookingId).update({
      gstError: error.message,
      gstProcessing: false,
      gstRetryRequired: true
    });
  }
}

// Start the server and listener
app.listen(port, () => {
  console.info(`\nUrban Culture GST Node Server is active!`);
  console.info(`Server URL: http://localhost:${port}`);
  console.info(`Health Check: http://localhost:${port}/health`);
  console.info('-------------------------------------------\n');
  
  startFirestoreListener();
});
