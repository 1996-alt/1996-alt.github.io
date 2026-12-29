# Keep the JavaScript bridge methods visible to the WebView.
-keepclassmembers class io.github.coating.MainActivity$CoatingAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keep class io.github.coating.MainActivity { *; }
