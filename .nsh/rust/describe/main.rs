//! Describes the app's UI sets for `nsh`: one JSON document on standard
//! output (nsh-core `ui::description`). A set `#[native_module]` split
//! is made both ways, and its parts kept only when it registers the same.

fn main() {
    println!("{}", nsh_core::element::description::describe_split(&[set_app_nsh_app_cadence], &[split_app_nsh_app_cadence]));
}

/// The UI set of the crate nsh-app-cadence: the entry `#[native_module("…")]` makes in it.
fn set_app_nsh_app_cadence() -> nsh_core::element::Registry {
    #[allow(unused_imports)]
    use app_nsh_app_cadence::*;
    __nsh_native_module() // the crate nsh-app-cadence (nsh.json "rust")
}

// Without the entry: nsh's stand-in, which fails the build saying what to add.
#[allow(unused_imports)]
use nsh_core::element::__private::no_native_module as __nsh_native_module;

/// The parts of the UI set of the crate nsh-app-cadence, if `#[native_module]` split it.
fn split_app_nsh_app_cadence() -> Option<nsh_core::element::description::Split> {
    #[allow(unused_imports)]
    use app_nsh_app_cadence::*;
    __nsh_native_module_split()
}

// Without the entry: not split.
#[allow(unused_imports)]
use nsh_core::element::__private::native_module_unsplit as __nsh_native_module_split;

// The features the app's programs share (`.nsh/rust/hack`).
use workspace_hack as _;
