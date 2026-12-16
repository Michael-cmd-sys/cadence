//! The Rust app's executable: its root with `nsh/base` and the app's
//! components, on nsh_linux_app's runner; no JS runtime.

fn main() -> std::process::ExitCode {
    #[cfg(target_os = "linux")]
    {
        nsh_platform_linux::set_ui_sets(vec![nsh_base::registry_of([nsh_base::parts::core as nsh_base::parts::Part]), set_app_nsh_app_cadence()]);
        nsh_platform_linux::set_components(app_components);
        nsh_linux_app::run_rust(app_root())
    }
    #[cfg(not(target_os = "linux"))]
    nsh_linux_app::main()
}

/// The UI set of the crate nsh-app-cadence: the entry `#[native_module("…")]` makes in it.
#[cfg(target_os = "linux")]
fn set_app_nsh_app_cadence() -> nsh_core::element::Registry {
    #[allow(unused_imports)]
    use app_nsh_app_cadence::*;
    __nsh_native_module() // the crate nsh-app-cadence (nsh.json "rust")
}

// Without the entry: nsh's stand-in, which fails the build saying what to add.
#[cfg(target_os = "linux")]
#[allow(unused_imports)]
use nsh_core::element::__private::no_native_module as __nsh_native_module;

/// The app's native components on this platform: what `#[native_components(linux)]` registers in its crates.
#[cfg(target_os = "linux")]
fn app_components(__nsh_components: &nsh_platform_linux::Components) {
    {
        #[allow(unused_imports)]
        use app_nsh_app_cadence::*;
        __nsh_native_components_linux(__nsh_components); // the crate nsh-app-cadence (nsh.json "rust")
    }
}

// Without the entry: nsh's stand-in, which registers nothing.
#[cfg(target_os = "linux")]
#[allow(unused_imports)]
use nsh_core::element::__private::no_native_components as __nsh_native_components_linux;

/// The app's root (`nsh.json` `"root"`), with its theme, appearance and
/// status bar.
#[cfg(target_os = "linux")]
fn app_root() -> nsh_core::element::Root {
    nsh_core::element::Root::of::<app_nsh_app_cadence::App>()
        .app_id("com.example.cadence")
        .app_info_json("{\"id\":\"com.example.cadence\",\"name\":\"cadence\",\"version\":\"1.0.0\",\"build\":1,\"development\":true}")
}
