import {
  View,
  Text,
  ActivityIndicator,
  Alert,
  BackHandler,
  Animated,
  TouchableOpacity,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";

// Injected JavaScript to hide browser elements and make it feel like an app
const INJECTED_JAVASCRIPT = `
  (function() {
    // Hide browser-specific elements and navigation
    const hideElements = () => {
      // Hide any potential browser UI elements
      const elementsToHide = [
        'header[role="banner"]',
        '.browser-header',
        '.navigation-bar',
        '.top-nav',
        '.site-header',
        '[class*="refresh"]',
        '[class*="browser"]',
        '[class*="chrome"]',
        'nav.navbar',
        '.header-navigation',
        '.main-navigation'
      ];
      
      elementsToHide.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          if (el) {
            el.style.display = 'none !important';
            el.remove();
          }
        });
      });

      // Remove any meta viewport restrictions
      const viewport = document.querySelector('meta[name="viewport"]');
      if (viewport) {
        viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes');
      }

      // Add app-like styling
      document.body.style.background = '#1e293b';
      document.documentElement.style.background = '#1e293b';
      
      // Hide scroll bars for cleaner look
      document.documentElement.style.overflow = 'auto';
      document.body.style.overflow = 'auto';
      
      // Add subtle padding at top for status bar area
      document.body.style.paddingTop = '0px';
      document.body.style.margin = '0px';

      // Make it feel more native
      document.body.style.webkitUserSelect = 'none';
      document.body.style.webkitTouchCallout = 'none';
      
      // Smooth scrolling
      document.documentElement.style.scrollBehavior = 'smooth';
      
      // Remove any existing focus outlines that might look web-like
      const style = document.createElement('style');
      style.textContent = \`
        * { 
          -webkit-tap-highlight-color: rgba(0,0,0,0) !important;
          outline: none !important;
        }
        a, button, input, textarea, select {
          -webkit-appearance: none !important;
          border-radius: 8px !important;
        }
        .btn, button {
          border-radius: 12px !important;
          padding: 12px 24px !important;
        }
        input[type="text"], input[type="email"], input[type="password"], textarea {
          border-radius: 8px !important;
          padding: 12px !important;
          border: 1px solid #e2e8f0 !important;
        }
      \`;
      document.head.appendChild(style);
    };

    // Run immediately and also after DOM changes
    hideElements();
    
    // Use MutationObserver to handle dynamic content
    const observer = new MutationObserver(hideElements);
    observer.observe(document.body, { 
      childList: true, 
      subtree: true 
    });

    // Listen for page navigation or changes
    window.addEventListener('load', hideElements);
    window.addEventListener('DOMContentLoaded', hideElements);
    
    // Periodically check and clean up (for dynamic sites)
    setInterval(hideElements, 2000);

    // Message the React Native app when page is ready
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'page_ready',
      url: window.location.href
    }));

    // Override console.log to send notifications to React Native
    const originalLog = console.log;
    console.log = function(...args) {
      originalLog.apply(console, args);
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'console_log',
        message: args.join(' ')
      }));
    };

    // Listen for any notification-like events
    document.addEventListener('click', function(e) {
      const target = e.target;
      const text = target.textContent || target.innerText || '';
      
      // Check if it's a notification-related element
      if (text.toLowerCase().includes('notification') || 
          text.toLowerCase().includes('alert') ||
          target.classList.contains('notification') ||
          target.classList.contains('alert')) {
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'notification_triggered',
          text: text
        }));
      }
    });

    true; // Return true to indicate successful injection
  })();
`;

export default function MainScreen() {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [error, setError] = useState(null);

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );
    return () => backHandler.remove();
  }, [canGoBack]);

  const playNotificationSound = async () => {
    try {
      // Use haptic feedback for notification
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error("Error playing notification haptic:", error);
    }
  };

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      switch (data.type) {
        case "page_ready":
          console.log("DCMitra page loaded successfully");
          break;
        case "notification_triggered":
          playNotificationSound();
          break;
        case "console_log":
          console.log("WebView:", data.message);
          break;
      }
    } catch (error) {
      console.log("WebView message:", event.nativeEvent.data);
    }
  };

  const handleLoadStart = () => {
    setIsLoading(true);
    setError(null);
  };

  const handleLoadEnd = () => {
    setIsLoading(false);
    // Fade in the WebView once loaded
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  };

  const handleError = (syntheticEvent) => {
    const { nativeEvent } = syntheticEvent;
    console.error("WebView error:", nativeEvent);
    setError("Failed to load DCMitra. Please check your internet connection.");
    setIsLoading(false);
  };

  const handleNavigationStateChange = (navState) => {
    setCanGoBack(navState.canGoBack);
  };

  const handleRetry = () => {
    setError(null);
    setIsLoading(true);
    webViewRef.current?.reload();
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#1E293B" }}>
      <StatusBar style="light" backgroundColor="#1E293B" translucent={false} />

      {/* Error State */}
      {error && (
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 32,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          }}
        >
          <LinearGradient
            colors={["#1E293B", "#334155"]}
            style={{
              flex: 1,
              width: "100%",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: "rgba(239, 68, 68, 0.2)",
                justifyContent: "center",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <Text style={{ fontSize: 32 }}>⚠️</Text>
            </View>
            <Text
              style={{
                fontSize: 20,
                fontWeight: "600",
                color: "#FFFFFF",
                textAlign: "center",
                marginBottom: 16,
              }}
            >
              Connection Error
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#94A3B8",
                textAlign: "center",
                marginBottom: 32,
                lineHeight: 24,
              }}
            >
              {error}
            </Text>
            <TouchableOpacity
              onPress={handleRetry}
              style={{
                backgroundColor: "#0EA5E9",
                paddingVertical: 14,
                paddingHorizontal: 32,
                borderRadius: 12,
              }}
              activeOpacity={0.8}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "600",
                  color: "#FFFFFF",
                }}
              >
                Try Again
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      )}

      {/* WebView */}
      {!error && (
        <Animated.View
          style={{
            flex: 1,
            opacity: fadeAnim,
            paddingTop: insets.top,
          }}
        >
          <WebView
            ref={webViewRef}
            source={{ uri: "https://www.dcmitra.in" }}
            injectedJavaScript={INJECTED_JAVASCRIPT}
            onMessage={handleMessage}
            onLoadStart={handleLoadStart}
            onLoadEnd={handleLoadEnd}
            onError={handleError}
            onNavigationStateChange={handleNavigationStateChange}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            allowsBackForwardNavigationGestures={true}
            style={{
              backgroundColor: "#1E293B",
            }}
            // Additional props for better app-like experience
            pullToRefreshEnabled={true}
            bounces={false}
            scrollEnabled={true}
            // Security and privacy settings
            thirdPartyCookiesEnabled={true}
            sharedCookiesEnabled={true}
            // Performance settings
            cacheEnabled={true}
            // iOS specific props
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
          />
        </Animated.View>
      )}

      {/* Loading Overlay */}
      {isLoading && !error && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "#1E293B",
            justifyContent: "center",
            alignItems: "center",
            paddingTop: insets.top,
          }}
        >
          <LinearGradient
            colors={["#1E293B", "#334155"]}
            style={{
              flex: 1,
              width: "100%",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: "#0EA5E9",
                justifyContent: "center",
                alignItems: "center",
                marginBottom: 32,
                shadowColor: "#0EA5E9",
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.8,
                shadowRadius: 20,
                elevation: 20,
              }}
            >
              <Text
                style={{
                  fontSize: 24,
                  fontWeight: "bold",
                  color: "#FFFFFF",
                }}
              >
                DC
              </Text>
            </View>

            <ActivityIndicator
              size="large"
              color="#0EA5E9"
              style={{ marginBottom: 16 }}
            />
            <Text
              style={{
                fontSize: 16,
                color: "#94A3B8",
                textAlign: "center",
              }}
            >
              Loading DCMitra...
            </Text>
          </LinearGradient>
        </View>
      )}
    </View>
  );
}
