package com.liftosaur.www.twa.agesignals

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.liftosaur.www.twa.specs.NativeLiftosaurAgeSignalsSpec

class LiftosaurAgeSignalsPackage : BaseReactPackage() {

    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        when (name) {
            NativeLiftosaurAgeSignalsSpec.NAME -> LiftosaurAgeSignalsModule(reactContext)
            else -> null
        }

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider =
        ReactModuleInfoProvider {
            mapOf(
                NativeLiftosaurAgeSignalsSpec.NAME to ReactModuleInfo(
                    NativeLiftosaurAgeSignalsSpec.NAME,
                    LiftosaurAgeSignalsModule::class.java.name,
                    false, false, false, true
                )
            )
        }
}
