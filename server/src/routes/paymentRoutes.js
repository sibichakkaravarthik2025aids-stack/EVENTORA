import express from 'express';
import { Router } from 'express';
import { razorpayWebhook } from '../controllers/paymentController.js';

const router = Router();
router.post('/razorpay/webhook', express.raw({ type: 'application/json', limit: '1mb' }), razorpayWebhook);

export default router;
