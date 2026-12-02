export interface RecoveryLogPayload {
    tx_id: string;
    source_node: string;
    target_node: string;
    operation: 'INSERT' | 'UPDATE' | 'DELETE'; 
    row_data: any;
}

export interface RecoveryLogRow {
    LogID: number;
    TxnID: string;
    TargetNodeID: string;
    OperationType: string;
    DataPayload: string;
    Status: string;
    Timestamp: Date;
}