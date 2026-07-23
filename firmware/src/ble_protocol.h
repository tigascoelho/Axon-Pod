#pragma once

#include <stdint.h>

// ================================
// AXON BLE PROTOCOL v1.0
// ================================

enum class BleCommand : uint8_t
{
    START_SESSION = 0x01,
    STOP_SESSION  = 0x02,
    SYNC_SESSION  = 0x03,
    RESET_SESSION = 0x04,
    PING          = 0x05
};

enum class BleResponse : uint8_t
{
    OK            = 0x80,
    ERROR         = 0x81,
    BUSY          = 0x82,
    INVALID_CMD   = 0x83
};