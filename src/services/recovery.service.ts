import { pools } from '../config/db';
import { NodeName } from '../config/dbConfig';
import { RecoveryLogPayload } from '../types/recovery.types';

export async function logFailedTransaction(localNode: NodeName, payload: RecoveryLogPayload) {
    try {
        const query = `
            INSERT INTO Recovery_Log (TxnID, TargetNodeID, OperationType, DataPayload, Status) 
            VALUES (?, ?, ?, ?, 'COMMITTED_LOCAL_PENDING_RECOVERY')
        `;
        

        await pools[localNode].execute(query, [
            payload.tx_id, 
            payload.target_node, 
            payload.operation, 
            JSON.stringify(payload.row_data)
        ]);
        
        console.log(`[RECOVERY LOG] Saved failed tx ${payload.tx_id} to ${localNode} targeting ${payload.target_node}`);
    } catch (error) {
        console.error(`[RECOVERY ERROR] Could not write to log:`, error);
        throw error;
    }
}

export async function syncMissedTransactions(sourceNode: NodeName, targetNode: NodeName) {
    console.log(`[SYNC START] Looking for missed transactions in ${sourceNode} targeting ${targetNode}...`);

    try {

        const query = `SELECT * FROM Recovery_Log WHERE TargetNodeID = ? AND Status = 'COMMITTED_LOCAL_PENDING_RECOVERY'`;
        const [rows]: any = await pools[sourceNode].execute(query, [targetNode]);

        if (rows.length === 0) {
            console.log(`[SYNC] No missed transactions found for ${targetNode}.`);
            return { success: true, syncedCount: 0 };
        }

        let syncedCount = 0;
        for (const row of rows) {

            const payload = typeof row.DataPayload === 'string' ? JSON.parse(row.DataPayload) : row.DataPayload;
            const operation = row.OperationType;

            try {

                let sql = '';
                const values = [];

                if (operation === 'UPDATE') {

                    const keys = Object.keys(payload).filter(k => k !== 'trip_id');
                    
                    if (keys.length === 0) {
                        console.log(`[SYNC SKIP] No fields to update for tx ${row.TxnID}`);
                        continue;
                    }
                    
                    const setClause = keys.map(k => `${k} = ?`).join(', ');
                    sql = `UPDATE trips SET ${setClause} WHERE trip_id = ?`;
                    
                    keys.forEach(k => values.push(payload[k]));
                    values.push(payload.trip_id);
                } else if (operation === 'INSERT') {
                    sql = `INSERT INTO trips (trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance) VALUES (?, ?, ?, ?, ?, ?)`;
                    values.push(payload.trip_id, payload.pickup_date, payload.pickup_borough, payload.payment_method, payload.total_amount, payload.trip_distance);
                } else if (operation === 'DELETE') {
                    sql = `DELETE FROM trips WHERE trip_id = ?`;
                    values.push(payload.trip_id);
                }

                await pools[targetNode].execute(sql, values);

                await pools[sourceNode].execute(
                    `UPDATE Recovery_Log SET Status = 'SYNCED' WHERE LogID = ?`, 
                    [row.LogID]
                );

                syncedCount++;
                console.log(`[SYNC] Successfully replayed tx ${row.TxnID} on ${targetNode}`);

            } catch (replayError) {
                console.error(`[SYNC ERROR] Failed to replay tx ${row.TxnID}:`, replayError);

            }
        }

        console.log(`[SYNC COMPLETE] Synced ${syncedCount} transactions to ${targetNode}.`);
        return { success: true, syncedCount };

    } catch (error) {
        console.error(`[SYNC FATAL ERROR]`, error);
        throw error;
    }
}