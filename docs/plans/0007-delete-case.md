# 0007: Delete a practice case

A student can open a case card's settings menu and delete the case.

1. Add a catalog-only DELETE endpoint with a local deletion marker. The next catalog read excludes the case, and a direct consultation lookup returns 404.
2. Add a three-dot menu and a confirmation before the frontend calls the endpoint. Verify the card disappears and the popup contains only Delete case.

Markers apply to both imported and authored cases. The pinned source and authored JSON remain intact, and active sessions keep their loaded case.
