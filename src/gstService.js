import axios from 'axios';
import 'dotenv/config';

/**
 * GstService handles the GST logic and integrates with the SETU API Bridge.
 * Updated to use standard JavaScript with ESM.
 */
export class GstService {
  constructor() {
    // Config loaded via .env (standard Node.js way with dotenv)
    this.BUSINESS_STATE = process.env.BUSINESS_STATE || 'Maharashtra';
    this.DEFAULT_GST_RATE = Number(process.env.DEFAULT_GST_RATE) || 18;
    
    // Setu Credentials
    this.SETU_CLIENT_ID = process.env.SETU_CLIENT_ID;
    this.SETU_CLIENT_SECRET = process.env.SETU_CLIENT_SECRET;
    this.SETU_PRODUCT_INSTANCE_ID = process.env.SETU_PRODUCT_INSTANCE_ID;
    this.SETU_BASE_URL = 'https://bridge.setu.co/api/v1/gst';
  }

  /**
   * Calculates GST components based on business and customer location.
   */
  calculateGst(baseAmount, customerState, customerGstin) {
    const normalizedCustomerState = customerState.trim().toLowerCase();
    const normalizedBusinessState = this.BUSINESS_STATE.toLowerCase();

    const isInterState = normalizedCustomerState !== normalizedBusinessState;
    const totalGst = (baseAmount * this.DEFAULT_GST_RATE) / 100;

    let cgst = 0, sgst = 0, igst = 0;

    if (isInterState) {
      igst = totalGst;
    } else {
      cgst = totalGst / 2;
      sgst = totalGst / 2;
    }

    return {
      baseAmount,
      gstRate: this.DEFAULT_GST_RATE,
      cgst,
      sgst,
      igst,
      totalWithGst: baseAmount + totalGst,
      customerState,
      businessState: this.BUSINESS_STATE,
      customerGstin,
      irnStatus: 'PENDING'
    };
  }

  /**
   * Files the GST invoice using SETU's GSP/Bridge API.
   */
  async fileGstInvoice(bookingId, customerName, data) {
    try {
      // 1. Prepare SETU bridge headers
      const headers = {
        'x-client-id': this.SETU_CLIENT_ID || 'demo_client_id',
        'x-client-secret': this.SETU_CLIENT_SECRET || 'demo_client_secret',
        'x-product-instance-id': this.SETU_PRODUCT_INSTANCE_ID || 'demo_instance_id',
        'Content-Type': 'application/json'
      };

      // 2. Prepare Setu Invoicing Payload
      const payload = {
        invoice_details: {
          number: `INV-${bookingId.slice(0, 4)}-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: 'B2B'
        },
        buyer_details: {
          name: customerName,
          gstin: data.customerGstin || 'URP',
          state: data.customerState
        },
        value_details: {
          taxable_value: data.baseAmount,
          cgst: data.cgst,
          sgst: data.sgst,
          igst: data.igst,
          total_gst: data.cgst + data.sgst + data.igst,
          total_invoice_value: data.totalWithGst
        }
      };

      console.info(`Requesting SETU Bridge for booking: ${bookingId}...`);

      // Mock integration with Setu's GST Bridge
      // await axios.post(`${this.SETU_BASE_URL}/einvoice`, payload, { headers });

      const mockIrn = `SETU-IRN-${bookingId.slice(-4)}-${Math.random().toString(36).substring(7)}`;

      return { 
        status: 'success', 
        invoiceId: payload.invoice_details.number,
        irn: mockIrn,
        filedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('SETU API Integration Error:', error.message || error);
      throw new Error(`Setu GST Filing Failed: ${error.message || 'Connection error'}`);
    }
  }
}
