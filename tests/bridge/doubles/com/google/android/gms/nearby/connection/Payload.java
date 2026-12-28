package com.google.android.gms.nearby.connection;
public class Payload {
 public static class Type{public static final int BYTES=1;}
 public int getType(){return Type.BYTES;}
 public long getId(){return 1;}
 byte[] data;
 public static Payload fromBytes(byte[] data){Payload p=new Payload();p.data=data.clone();return p;}
 public byte[] asBytes(){return data;}
}
