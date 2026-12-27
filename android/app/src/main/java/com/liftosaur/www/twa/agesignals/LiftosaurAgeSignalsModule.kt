package com.liftosaur.www.twa.agesignals

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.google.android.play.agesignals.AgeSignalsAccessRequest
import com.google.android.play.agesignals.AgeSignalsException
import com.google.android.play.agesignals.AgeSignalsManager
import com.google.android.play.agesignals.AgeSignalsManagerFactory
import com.google.android.play.agesignals.AgeSignalsRequest
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest
import com.google.android.play.agesignals.model.AgeRangeSource
import com.google.android.play.agesignals.model.AgeSignalsStatus
import com.google.android.play.agesignals.model.ApplicableAgeFeature
import com.liftosaur.www.twa.specs.NativeLiftosaurAgeSignalsSpec

class LiftosaurAgeSignalsModule(reactContext: ReactApplicationContext) :
    NativeLiftosaurAgeSignalsSpec(reactContext) {

    override fun check(promise: Promise) {
        val manager = AgeSignalsManagerFactory.create(reactApplicationContext)
        manager.getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
            .addOnSuccessListener { result ->
                if (!result.features().contains(ApplicableAgeFeature.MANDATORY_SHARING)) {
                    promise.resolve(kind("notApplicable"))
                } else {
                    requestAccess(manager, promise)
                }
            }
            .addOnFailureListener { e -> promise.resolve(error(e)) }
    }

    private fun requestAccess(manager: AgeSignalsManager, promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.resolve(errorCode("no_activity"))
            return
        }
        manager.requestAgeSignalsAccess(AgeSignalsAccessRequest.builder().setActivity(activity).build())
            .addOnSuccessListener { access ->
                when (access.ageSignalsStatus()) {
                    AgeSignalsStatus.SHARED -> readSignals(manager, promise)
                    AgeSignalsStatus.NOT_SHARED -> promise.resolve(kind("declined"))
                    AgeSignalsStatus.VERIFICATION_REQUIRED -> promise.resolve(kind("verificationRequired"))
                    else -> promise.resolve(errorCode("status_${access.ageSignalsStatus()}"))
                }
            }
            .addOnFailureListener { e -> promise.resolve(error(e)) }
    }

    private fun readSignals(manager: AgeSignalsManager, promise: Promise) {
        manager.checkAgeSignals(AgeSignalsRequest.builder().build())
            .addOnSuccessListener { signals ->
                val map = kind("shared")
                signals.ageLower()?.let { map.putInt("lower", it) }
                signals.ageUpper()?.let { map.putInt("upper", it) }
                sourceName(signals.ageRangeSource())?.let { map.putString("source", it) }
                promise.resolve(map)
            }
            .addOnFailureListener { e -> promise.resolve(error(e)) }
    }

    private fun sourceName(source: Int?): String? =
        when (source) {
            AgeRangeSource.TIER_A -> "TIER_A"
            AgeRangeSource.TIER_B -> "TIER_B"
            AgeRangeSource.TIER_C -> "TIER_C"
            AgeRangeSource.TIER_D -> "TIER_D"
            else -> null
        }

    private fun kind(value: String): WritableMap = Arguments.createMap().apply { putString("kind", value) }

    private fun errorCode(code: String): WritableMap = kind("error").apply { putString("code", code) }

    private fun error(e: Exception): WritableMap =
        errorCode(if (e is AgeSignalsException) "age_signals_${e.errorCode}" else e.javaClass.simpleName)
}
