#import "AppIdentity.h"
#import <UIKit/UIKit.h>

static NSString *const kDefaultId = @"default";

static NSString *const kErrorUnsupported = @"E_UNSUPPORTED";
static NSString *const kErrorUnknownIdentity = @"E_UNKNOWN_IDENTITY";
static NSString *const kErrorChangeFailed = @"E_CHANGE_FAILED";

@implementation AppIdentity

+ (NSString *)moduleName
{
  return @"AppIdentity";
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAppIdentitySpecJSI>(params);
}

#pragma mark - Discovery

/**
 * Alternate icon names Xcode wrote into the built Info.plist
 * (requires the build setting "Include All App Icon Assets" = Yes).
 * Sorted for a stable order: a dictionary has none.
 */
- (NSArray<NSString *> *)alternateIconNames
{
  static NSArray<NSString *> *names;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    NSMutableSet<NSString *> *found = [NSMutableSet set];
    // iPhone and iPad can have separate icon dictionaries
    for (NSString *key in @[ @"CFBundleIcons", @"CFBundleIcons~ipad" ]) {
      NSDictionary *icons = [NSBundle.mainBundle objectForInfoDictionaryKey:key];
      NSDictionary *alternates = icons[@"CFBundleAlternateIcons"];
      if ([alternates isKindOfClass:NSDictionary.class]) {
        [found addObjectsFromArray:alternates.allKeys];
      }
    }
    [found removeObject:kDefaultId]; // 'default' is reserved for the primary icon
    names = [found.allObjects sortedArrayUsingSelector:@selector(compare:)];
  });
  return names;
}

#pragma mark - Spec methods

- (void)isSupported:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    BOOL supported = UIApplication.sharedApplication.supportsAlternateIcons &&
                     self.alternateIconNames.count > 0;
    resolve(@(supported));
  });
}

- (void)getAvailableIdentities:(RCTPromiseResolveBlock)resolve
                        reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *result = [NSMutableArray arrayWithObject:kDefaultId];
  [result addObjectsFromArray:self.alternateIconNames];
  resolve(result);
}

- (void)getCurrentIdentity:(RCTPromiseResolveBlock)resolve
                    reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    NSString *current = UIApplication.sharedApplication.alternateIconName;
    resolve(current ?: kDefaultId);
  });
}

- (void)setIdentity:(NSString *)identityId
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
  BOOL isDefault = [identityId isEqualToString:kDefaultId];

  if (!isDefault && ![self.alternateIconNames containsObject:identityId]) {
    NSString *available =
        [[@[ kDefaultId ] arrayByAddingObjectsFromArray:self.alternateIconNames]
            componentsJoinedByString:@", "];
    reject(kErrorUnknownIdentity,
           [NSString stringWithFormat:@"Unknown identity \"%@\". Available: %@",
                                      identityId, available],
           nil);
    return;
  }

  dispatch_async(dispatch_get_main_queue(), ^{
    UIApplication *app = UIApplication.sharedApplication;

    if (!app.supportsAlternateIcons) {
      reject(kErrorUnsupported,
             @"This device does not support alternate app icons.", nil);
      return;
    }

    // Primary icon = nil. Never pass "AppIcon": on some iOS versions
    // that breaks the icon API until the device restarts.
    NSString *iconName = isDefault ? nil : identityId;

    // Already active: skip the call, which also skips the system alert
    NSString *current = app.alternateIconName;
    if ((iconName == nil && current == nil) || [iconName isEqualToString:current]) {
      resolve(nil);
      return;
    }

    [app setAlternateIconName:iconName
            completionHandler:^(NSError *_Nullable error) {
              if (error) {
                reject(kErrorChangeFailed, error.localizedDescription, error);
              } else {
                resolve(nil);
              }
            }];
  });
}

@end