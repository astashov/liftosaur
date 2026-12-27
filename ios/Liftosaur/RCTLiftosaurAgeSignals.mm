#import "RCTLiftosaurAgeSignals.h"
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#import <React_RCTAppDelegate/RCTDefaultReactNativeFactoryDelegate.h>
#import "Liftosaur-Swift.h"

@implementation RCTLiftosaurAgeSignals

RCT_EXPORT_MODULE(LiftosaurAgeSignals)

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

- (void)check:(RCTPromiseResolveBlock)resolve
       reject:(RCTPromiseRejectBlock)reject {
  dispatch_async(dispatch_get_main_queue(), ^{
    UIViewController *viewController = RCTPresentedViewController();
    [[LiftosaurAgeSignalsImpl shared] checkWithViewController:viewController
                                                   completion:^(NSDictionary<NSString *, id> *result) {
      resolve(result);
    }];
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeLiftosaurAgeSignalsSpecJSI>(params);
}

@end
