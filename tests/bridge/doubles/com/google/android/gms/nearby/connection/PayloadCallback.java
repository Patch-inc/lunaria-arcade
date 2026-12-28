package com.google.android.gms.nearby.connection;
public abstract class PayloadCallback {
 public abstract void onPayloadReceived(String from, Payload payload);
 public abstract void onPayloadTransferUpdate(String from, PayloadTransferUpdate update);
}
