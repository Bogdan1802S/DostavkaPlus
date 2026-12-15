"""Local test provider. No payment details or external charges."""

import secrets, hmac

KEY = secrets.token_bytes(32)


def signature(operation, order_id, total, result):
    return hmac.digest(
        KEY, f"{operation}:{order_id}:{total}:{result}".encode(), "sha256"
    )


def simulate(order, result):
    payload = (order.operation, order.id, order.summary["total"], result)
    return payload, signature(*payload)


def confirmed(order, payload, mac):
    return payload[:3] == (
        order.operation,
        order.id,
        order.summary["total"],
    ) and hmac.compare_digest(mac, signature(*payload))


def reconcile(operation):
    # The simulator never submits unavailable transactions to a bank.
    return "failed" if operation else "unknown"
