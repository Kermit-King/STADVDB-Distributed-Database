import mysql from 'mysql2/promise';
import { dbConfig, NodeName } from './dbConfig';

export const pools: Record<NodeName, mysql.Pool> = {
    Node1_Central: mysql.createPool(dbConfig.Node1_Central),
    Node2: mysql.createPool(dbConfig.Node2),
    Node3: mysql.createPool(dbConfig.Node3)
};