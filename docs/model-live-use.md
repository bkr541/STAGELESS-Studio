# Model preparation for Live Use

Media Manager → Media Details → Output has a **Prepare** group above the existing
**Model Output** group. **Live Use** toggles preparation of the selected saved
model version. Two disabled **Coming Soon** buttons reserve future actions.
Generated and imported user models use the same path. Unsaved models cannot be
prepared; unsaved edits never replace the selected saved version.

Selections persist on this device under an account-specific local-storage key.
Only validated model IDs and immutable versions persist, never model bytes,
credentials, signed URLs or transient readiness. The authenticated application
restores selections and prepares them sequentially, independently of the Media
Manager and the active preset. Sign-out, account changes and application cleanup
abort pending jobs, remove borrowing grants, and release preparation leases.

Status is Not Prepared, Queued, Preparing, Ready or Failed. Ready means the saved
model has been authorized, downloaded, validated and decoded, and its template is
retained for Cinema 2.0. Compatible presets acquire this same template, sharing
geometry and textures while cloning their own scene materials. Preset changes do
not release the preparation lease. Turning Live Use off drops that lease; an
active preset keeps its own lease until it stops using the model.

Preparation retains at most 256 MiB of estimated model geometry/texture memory
and 32 selected versions. Estimates are not actual process RAM or GPU residency.
Models are decoded one at a time; a model which would exceed the retained budget
is released and reports Failed, with retry after another selection is turned off.
Transient decoding memory and active-preset resources are additional costs.
Ready selections are never silently evicted to make room for another selection.

Preparation authorizes the exact owner and pinned version before retaining it.
Ready models can be borrowed without a network round trip while a 60-second
authorization grant is valid. The application revalidates every 30 seconds, on
focus, on reconnection and on model-library revision changes. Library changes
immediately invalidate borrowing grants before the background check. Confirmed
deletion or denial releases the preparation lease and reports failure. Transient
network failures keep the decoded template; acquires without a valid grant use
the normal authorization path. Disabling a selection during a check cannot
recreate its borrowing grant. Existing preset account-change handling remains
responsible for clearing active private model subtrees.

Live Use prepares the model, not every possible destination preset. Shader
compilation, renderer-specific texture uploads, lighting, effects, and derived
model representations may still prepare when a preset activates. This feature
does not promise a zero-latency preset switch or persistent offline access.

Implementation: `Cinema2LiveModelPreparation` owns the queue, preference state,
budget and leases; its runtime binds to application/account lifecycle;
`Cinema2UserModelCache` shares retained templates with the existing model slot.
No runtime model assets or thumbnail images are added or changed.
