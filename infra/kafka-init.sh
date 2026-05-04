#!/bin/sh
set -e

BOOTSTRAP="kafka:29092"

create() {
  topic=$1
  partitions=${2:-3}
  echo "Creating topic: $topic"
  kafka-topics --bootstrap-server "$BOOTSTRAP" \
    --create --if-not-exists \
    --topic "$topic" \
    --partitions "$partitions" \
    --replication-factor 1
}

create "user.registered" 3
create "job.application.submitted" 3
create "job.application.status_changed" 3
create "notifications.dlq" 1

echo "Topics:"
kafka-topics --bootstrap-server "$BOOTSTRAP" --list
