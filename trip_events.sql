CREATE TABLE IF NOT EXISTS Trip_Events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    occurred_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
    request_id VARCHAR(100) NOT NULL,
    kind ENUM('transaction', 'replication') NOT NULL,
    operation VARCHAR(8) NOT NULL,
    trip_id BIGINT UNSIGNED NULL,
    coordinator_node TINYINT UNSIGNED NOT NULL,
    node_id TINYINT UNSIGNED NOT NULL,
    outcome ENUM('succeeded', 'failed', 'pending') NOT NULL,
    http_status SMALLINT UNSIGNED NOT NULL,
    INDEX events_kind_date (kind, occurred_at, id),
    INDEX events_node_date (node_id, occurred_at, id),
    INDEX events_date (occurred_at, id)
) ENGINE=InnoDB;
