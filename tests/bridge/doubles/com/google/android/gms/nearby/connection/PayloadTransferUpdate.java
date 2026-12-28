package com.google.android.gms.nearby.connection;
public class PayloadTransferUpdate {
 public static class Status{public static final int SUCCESS=0,FAILURE=1,CANCELED=2;}
 public int getStatus(){return Status.SUCCESS;}
}
