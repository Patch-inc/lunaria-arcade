package com.google.android.gms.nearby.connection;
public class AdvertisingOptions {public static class Builder {
  public Builder setStrategy(Strategy s){if(s!=Strategy.P2P_STAR)throw new AssertionError("wrong strategy");return this;}
  public AdvertisingOptions build(){return new AdvertisingOptions();}
 }}
