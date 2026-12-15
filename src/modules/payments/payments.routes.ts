import express from 'express';
import {
  createPaymentSchema,
  paymentIdParamSchema,
} from './payments.validation.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { paymentsController } from './payments.controller.js';

const router = express.Router();

router.post(
  '/',
  validate(createPaymentSchema, 'body'),
  paymentsController.createPayment,
);

router.get(
  '/:id',
  validate(paymentIdParamSchema, 'params'),
  paymentsController.getPaymentById,
);

export default router;
