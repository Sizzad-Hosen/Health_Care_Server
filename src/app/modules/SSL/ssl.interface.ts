export type IPaymentData = {
    amount: number;
    transactionId: string;
    name: string;
    email: string;
    address?: string | null;
    phoneNumber?: string | null;
    productName?: string;
    appointmentId?: string;
    doctorId?: string;
    scheduleId?: string;
};

export interface ISSLInitResponse {
    status: string;
    failedreason?: string;
    sessionkey?: string;
    GatewayPageURL?: string;
    redirectGatewayURL?: string;
    [key: string]: unknown;
}

export interface ISSLValidationResponse {
    status: string;
    tran_date: string;
    tran_id: string;
    val_id: string;
    amount: string;
    store_amount?: string;
    currency: string;
    bank_tran_id?: string;
    card_type?: string;
    card_no?: string;
    card_issuer?: string;
    card_brand?: string;
    risk_level?: string;
    risk_title?: string;
    [key: string]: unknown;
}
