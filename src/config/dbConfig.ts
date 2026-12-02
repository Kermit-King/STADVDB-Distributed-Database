import { PoolOptions } from 'mysql2/promise';

export type NodeName = 'Node1_Central' | 'Node2' | 'Node3';

export const dbConfig: Record<NodeName, PoolOptions> = {
    Node1_Central: {
        host: "103.231.240.136",
        port: 61213,
        user: "ddb_user",
        password: "Password1",
        database: "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    },
    Node2: {
        host: "103.231.240.136",
        port: 61214,
        user: "ddb_user",
        password: "Password1",
        database: "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    },
    Node3: {
        host: "103.231.240.136",
        port: 61215,
        user: "ddb_user",
        password: "Password1",
        database: "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    }
};