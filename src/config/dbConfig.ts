// src/config/dbConfig.ts
import 'dotenv/config'; // This loads the .env file automatically
import { PoolOptions } from 'mysql2/promise';

export type NodeName = 'Node1_Central' | 'Node2' | 'Node3';

export const dbConfig: Record<NodeName, PoolOptions> = {
    Node1_Central: {
        host: process.env.NODE1_HOST || "103.231.240.136",
        port: parseInt(process.env.NODE1_PORT || "61213", 10),
        user: process.env.DB_USER || "ddb_user",
        password: process.env.DB_PASSWORD || "Password1",
        database: process.env.DB_NAME || "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    },
    Node2: {
        host: process.env.NODE2_HOST || "103.231.240.136",
        port: parseInt(process.env.NODE2_PORT || "61214", 10),
        user: process.env.DB_USER || "ddb_user",
        password: process.env.DB_PASSWORD || "Password1",
        database: process.env.DB_NAME || "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    },
    Node3: {
        host: process.env.NODE3_HOST || "103.231.240.136",
        port: parseInt(process.env.NODE3_PORT || "61215", 10),
        user: process.env.DB_USER || "ddb_user",
        password: process.env.DB_PASSWORD || "Password1",
        database: process.env.DB_NAME || "mco2_db",
        connectTimeout: 5000,
        allowPublicKeyRetrieval: true
    }
};