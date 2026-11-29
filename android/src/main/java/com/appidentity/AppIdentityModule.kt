package com.appidentity

import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.annotations.ReactModule

@ReactModule(name = AppIdentityModule.NAME)
class AppIdentityModule(reactContext: ReactApplicationContext) :
  NativeAppIdentitySpec(reactContext) {

  override fun getName() = NAME

  /** One launcher <activity-alias> that declares our meta-data. */
  private data class Identity(
    val id: String,
    val component: ComponentName,
    val enabledInManifest: Boolean,
  )

  private val packageManager: PackageManager
    get() = reactApplicationContext.packageManager

  /** Discovered once: the manifest can't change while the app is running. */
  private val identities: List<Identity> by lazy { discoverIdentities() }

  private val hasDefault: Boolean
    get() = identities.any { it.id == DEFAULT_ID }

  // ---------------------------------------------------------------------------
  // Spec methods
  // ---------------------------------------------------------------------------

  override fun isSupported(promise: Promise) {
    promise.resolve(hasDefault)
  }

  override fun getAvailableIdentities(promise: Promise) {
    val result = Arguments.createArray()
    // 'default' first, then the rest in manifest order
    identities
      .sortedBy { if (it.id == DEFAULT_ID) 0 else 1 }
      .forEach { result.pushString(it.id) }
    promise.resolve(result)
  }

  override fun getCurrentIdentity(promise: Promise) {
    if (!hasDefault) {
      rejectUnsupported(promise)
      return
    }
    try {
      val current = identities.firstOrNull { isEnabled(it) }?.id ?: DEFAULT_ID
      promise.resolve(current)
    } catch (e: Exception) {
      promise.reject(E_CHANGE_FAILED, e.message, e)
    }
  }

  override fun setIdentity(identityId: String, promise: Promise) {
    if (!hasDefault) {
      rejectUnsupported(promise)
      return
    }
    val target = identities.firstOrNull { it.id == identityId }
    if (target == null) {
      promise.reject(
        E_UNKNOWN_IDENTITY,
        "Unknown identity \"$identityId\". Available: ${identities.joinToString { it.id }}",
      )
      return
    }
    try {
      // Already active and nothing else enabled: no system call, no launcher refresh
      val alreadyActive = isEnabled(target) &&
        identities.none { it !== target && isEnabled(it) }
      if (!alreadyActive) {
        applyIdentity(target)
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject(E_CHANGE_FAILED, e.message, e)
    }
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private fun discoverIdentities(): List<Identity> {
    val intent = Intent(Intent.ACTION_MAIN)
      .addCategory(Intent.CATEGORY_LAUNCHER)
      .setPackage(reactApplicationContext.packageName)

    // Include aliases that are disabled (in the manifest or at runtime)
    val flags = PackageManager.GET_META_DATA or PackageManager.MATCH_DISABLED_COMPONENTS

    val infos: List<ResolveInfo> =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        packageManager.queryIntentActivities(
          intent,
          PackageManager.ResolveInfoFlags.of(flags.toLong()),
        )
      } else {
        @Suppress("DEPRECATION")
        packageManager.queryIntentActivities(intent, flags)
      }

    return infos
      .mapNotNull { info ->
        val activity = info.activityInfo ?: return@mapNotNull null
        val id = activity.metaData?.getString(META_DATA_ID) ?: return@mapNotNull null
        Identity(
          id = id,
          component = ComponentName(activity.packageName, activity.name),
          enabledInManifest = activity.enabled,
        )
      }
      .distinctBy { it.id }
  }

  private fun isEnabled(identity: Identity): Boolean =
    when (packageManager.getComponentEnabledSetting(identity.component)) {
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
      PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> identity.enabledInManifest
      else -> false
    }

  private fun applyIdentity(target: Identity) {
    val flags = PackageManager.DONT_KILL_APP
    val others = identities.filter { it !== target }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      // Android 13+: one atomic call for all components
      val settings = buildList {
        add(
          PackageManager.ComponentEnabledSetting(
            target.component,
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
            flags,
          ),
        )
        others.forEach {
          add(
            PackageManager.ComponentEnabledSetting(
              it.component,
              PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
              flags,
            ),
          )
        }
      }
      packageManager.setComponentEnabledSettings(settings)
    } else {
      // Enable the target first, so the app always has a launcher entry
      packageManager.setComponentEnabledSetting(
        target.component,
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        flags,
      )
      others.forEach {
        packageManager.setComponentEnabledSetting(
          it.component,
          PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
          flags,
        )
      }
    }
  }

  private fun rejectUnsupported(promise: Promise) {
    promise.reject(
      E_UNSUPPORTED,
      "No app identities configured. Add <activity-alias> entries with " +
        "<meta-data android:name=\"$META_DATA_ID\" android:value=\"...\" /> to your " +
        "AndroidManifest.xml. One of them must have the value \"$DEFAULT_ID\" " +
        "and android:enabled=\"true\".",
    )
  }

  companion object {
    const val NAME = "AppIdentity"
    const val DEFAULT_ID = "default"
    const val META_DATA_ID = "react_native_app_identity.id"

    const val E_UNSUPPORTED = "E_UNSUPPORTED"
    const val E_UNKNOWN_IDENTITY = "E_UNKNOWN_IDENTITY"
    const val E_CHANGE_FAILED = "E_CHANGE_FAILED"
  }
}