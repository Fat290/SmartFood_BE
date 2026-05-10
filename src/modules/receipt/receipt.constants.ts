export const RECEIPT_QUEUE = 'receipt-processing';
export const PROCESS_RECEIPT_JOB = 'process-receipt';
export const PROCESS_FOOD_IMAGE_JOB = 'process-food-image';

export interface ProcessReceiptJobData {
  receiptId: string;
  userId: string;
  familyId?: string | null;
  /** receipt: ảnh hoá đơn; food-image: ảnh chụp thực phẩm */
  mode?: 'receipt' | 'food-image';
}
