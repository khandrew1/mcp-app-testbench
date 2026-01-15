# Permissions Testing Guide

This document describes the permissions testing features added to the MCP App Testbench.

## Overview

The testbench now includes comprehensive testing for all MCP App permissions as defined in the spec:
- **Camera** - Video capture
- **Microphone** - Audio input
- **Geolocation** - Location services
- **Clipboard Write** - Clipboard access

## Test Tools

### 1. Permissions Test App (Camera & Microphone)

**Tool name:** `permissions-test`

This is a dedicated app for testing camera and microphone permissions together.

**Features:**
- Live video feed from camera
- Real-time audio level visualization
- Snapshot capture functionality
- Combined permission request (both camera and mic at once)
- Visual feedback for permission states (idle, requesting, active, error)

**Usage:**
1. Call the `permissions-test` tool from your MCP host
2. Click "Start Camera & Mic" to request permissions
3. Once active, you'll see:
   - Live camera feed
   - Audio level meter showing microphone input
   - Options to take a snapshot or stop the stream

**Technical Details:**
- Uses `navigator.mediaDevices.getUserMedia()` for media access
- Real-time audio visualization using Web Audio API
- Canvas-based snapshot capture
- Proper cleanup of media streams on unmount

### 2. Testbench App (Geolocation & Clipboard)

**Tool name:** `testbench`

The main testbench now includes a "Permissions Tests" section in the Requests tab.

#### Geolocation

**Features:**
- Get current location with high accuracy
- Displays full position data including:
  - Latitude and longitude
  - Accuracy in meters
  - Altitude (if available)
  - Heading and speed (if available)
  - Timestamp

**Usage:**
1. Navigate to the Requests tab
2. Find the "Permissions Tests" section
3. Click "Get Location"
4. Grant permission when prompted
5. View the detailed position data

**Technical Details:**
- Uses `navigator.geolocation.getCurrentPosition()`
- Requests high accuracy mode
- 10-second timeout
- No cached positions (maximumAge: 0)

#### Clipboard

**Features:**
- Write text to clipboard
- Read text from clipboard
- Custom text input for testing

**Usage:**

**To test clipboard write:**
1. Enter text in the input field
2. Click "Write to Clipboard"
3. Grant permission when prompted (first time)
4. Success message will confirm the write

**To test clipboard read:**
1. Click "Read from Clipboard"
2. Grant permission when prompted (first time)
3. Current clipboard content will be displayed

**Technical Details:**
- Uses Clipboard API (`navigator.clipboard`)
- Requires user gesture or permission grant
- Async operations with proper error handling

## Permission Declaration

Permissions are declared in the server's resource metadata according to the MCP Apps spec:

### Testbench Resource
```typescript
_meta: {
  ui: {
    permissions: {
      geolocation: {},
      clipboardWrite: {},
    },
  },
}
```

### Permissions Test Resource
```typescript
_meta: {
  ui: {
    permissions: {
      camera: {},
      microphone: {},
    },
  },
}
```

## Testing Workflow

1. **Build the apps:**
   ```bash
   npm run build
   ```

2. **Start the server:**
   ```bash
   npm run serve
   # or for development with watch mode:
   npm run dev
   ```

3. **Connect with an MCP host** that supports the MCP Apps extension

4. **Test each permission:**
   - Camera & Microphone: Call `permissions-test` tool
   - Geolocation & Clipboard: Call `testbench` tool, navigate to Requests tab

## Expected Behavior

### Host Support
Hosts that support MCP Apps SHOULD:
- Honor the declared permissions in `_meta.ui.permissions`
- Set appropriate iframe `allow` attributes
- May prompt users for permission grants
- May deny permissions based on policy

### Graceful Degradation
Apps SHOULD NOT assume permissions are granted. The test apps include:
- Permission state detection
- Clear error messages when permissions are denied
- Visual feedback for permission states

## Browser Compatibility

These tests use standard Web APIs that require:
- Secure context (HTTPS or localhost)
- Modern browser with permission API support
- User gesture for some operations (clipboard)

## Spec Reference

These tests implement the permissions system defined in SEP-1865, specifically:

- **Section: UI Resource Format** - `_meta.ui.permissions` structure
- **Section: Host Capabilities** - Permission negotiation
- **Lines 171-196** - Permission types and Permission Policy mapping

## Files

- `/src/permissions-test-app.tsx` - Camera/microphone test app
- `/src/permissions-test-app.module.css` - Styles for permissions test
- `/src/permissions-test-app.html` - HTML entry point
- `/src/testbench-app.tsx` - Enhanced with geolocation and clipboard tests
- `/server.ts` - Updated with permissions metadata
