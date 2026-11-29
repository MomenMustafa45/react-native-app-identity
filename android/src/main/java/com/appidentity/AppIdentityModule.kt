package com.appidentity

import com.facebook.react.bridge.ReactApplicationContext

class AppIdentityModule(reactContext: ReactApplicationContext) :
  NativeAppIdentitySpec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeAppIdentitySpec.NAME
  }
}
