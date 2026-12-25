"""Field notes. Project keys match the public case-study anchors."""

shop = "https://github.com/Lakshya172/rinky-commerce-engine/blob/3dc371972b2fc34c02377e87c5aa9d38a67554a9/"
agent = "https://github.com/ronitsaha11/pratibimb/blob/d91e14a152ae7ee42cb95e867a448de59417f3e3/"
match = "https://github.com/Lakshya172/eligicore/blob/7b164c2e8e47ea72f2e1a8754a039163f3807081/"

reports = {
    "rinky": dict(
        slug="catalogue", topic="Production debugging", title="Two fixes for a 53 MB catalogue",
        intro="A jewellery store stopped listing products. One fix got the query working again. The other cut 46.4 MB from the response.",
        question="What belongs on a product card?",
        detail="Each card needs its primary image. The full gallery and video belong on the detail page. The list route now leaves those fields out, and the read-only query avoids creating a second gallery through a Mongoose virtual.",
        sections=[
            ("The query failed before the browser saw a byte",
             "The store displays the newest products first. When the listing went down, the important clue was a database error about a 32 MB in-memory sort. The server had to put the matching documents in order before it could return the catalogue.",
             "I added a descending index on createdAt. For the newest-first query, MongoDB can walk the index in order. A future filter can change the query plan, so I’d check the filtered and unfiltered paths separately."),
            ("Follow one image",
             "A product can have a primary photo, several gallery images and a video. Those media values live in the document as data URLs. The catalogue only displays the primary photo, but the original response also carried media for the detail view.",
             "I changed the list query to omit the gallery and video. Opening one product still retrieves the complete record. That gave me a concrete regression check. Browse a collection, open a product with several photos, then make sure its gallery is intact."),
            ("Keep the units honest",
             "The 32 MB figure describes working memory during the sort. The 53 MB figure describes a response. The two numbers come from different stages of a request, so subtracting one from the other would tell me nothing useful.",
             "The comparable list responses measured 53 MB and 6.6 MB. I can report the reduction in bytes. To report a speedup, I’d also need repeated timings with the same products, network conditions and cache state.")
        ],
        example="53 MB − 6.6 MB = 46.4 MB saved\n46.4 ÷ 53 ≈ 87.5% smaller",
        sources=[("Product routes",shop+"routes/products.js"),("Product index",shop+"models/Product.js")]),
    "pratibimb": dict(
        slug="half-pixel", topic="Browser inference", title="The half pixel that changed a model input",
        intro="Python and TypeScript drew the same screenshot at different heights. Comparing the intermediate images made the first wrong byte much easier to find.",
        question="Where did the two runtimes diverge?",
        detail="Six of 40 preprocessing fixtures disagreed with the Python reference. I narrowed the mismatch to rounding during resizing. The regression tests cover exact halves as well as the training sizes.",
        sections=[
            ("Start before inference",
             "For PratiBimb, our browser pipeline had to reproduce the image preparation used during training. The model sees a tensor of numbers. Two screenshots that look identical at a glance can produce quite different inputs.",
             "I compared the dimensions at each step before looking at model predictions. On six of the 40 fixtures, the browser had already diverged by the time it decided how tall to make the resized image."),
            ("A small case that explains the result",
             "Take a 1024 × 644 screenshot and scale its width to 640. The new height lands exactly halfway between two integers. Python chooses the even neighbour. JavaScript’s Math.round chooses the higher neighbour for this positive value.",
             "The extra row changes how the image is sampled and padded. In a separate 1280 × 721 fixture, up to 25.7% of the input bytes differed. That percentage describes a tensor comparison. It says nothing about the model’s accuracy."),
            ("Turn the mismatch into a test",
             "The training pipeline set the rule. I used half-even rounding on the browser side. The team’s regression checks include a table of tie cases, all 16 training sizes and a sweep across other halfway values.",
             "I’d keep both 402.5 and 403.5 in a small test. One rounds down and one rounds up. A fix that always floors the height would pass the first example and fail the second.")
        ],
        example="644 × 640 ÷ 1024 = 402.5\nPython round → 402 rows\nJavaScript Math.round → 403 rows",
        sources=[("Experiment record",agent+"artifacts/experiments/W1-QG03a-t1-production-robustness/decision.md"),("Preprocessing code",agent+"packages/perception/src/preprocess.ts")]),
    "eligicore": dict(
        slug="catalogue-cache", topic="Concurrency", title="What can two job applicants share?",
        intro="Fitting a ranking model on every request repeats work. EligiCore can reuse the job catalogue while evaluating each applicant independently.",
        question="What happens when jobs change order?",
        detail="The catalogue fingerprint includes ordering. If jobs swap positions, a new fit keeps each matrix row aligned with the right job. Tests compare every result field across a warm cache, a cold cache and an uncached calculation.",
        sections=[
            ("Draw the boundary around the jobs",
             "Imagine two applicants looking at the same vacancies. The catalogue vocabulary and job vectors are identical for both requests. Their resumes, eligibility decisions and relevance scores can differ.",
             "I cache the fitted catalogue in the service process. Each resume is transformed separately. Hard requirements still have their own evaluation path, so a close text match cannot waive a mandatory qualification."),
            ("Order is part of the input",
             "Each matrix row corresponds to a particular job. If I treated the catalogue as an unordered set, a reordered response could associate the first row with the wrong vacancy.",
             "The key includes the ordered matching inputs. A membership, ordering or matching-term change produces a different fingerprint. The older entry can stay in the bounded cache until eviction without answering the new request."),
            ("Two misses at once",
             "A lock guards lookup and eviction. Fitting runs outside the lock, so a slow first request for one catalogue does not block a lookup for another. Two simultaneous misses can still do the same fit twice.",
             "I accepted occasional duplicate work because fitting the same inputs is deterministic. The test I care about compares the complete response before and after a cache hit, including job identities and verdicts. A faster answer attached to the wrong job would be a failure.")
        ],
        example="Request 1   [A, B] → fit a catalogue\nRequest 2   [A, B] → reuse the fit\nRequest 3   [B, A] → different key",
        sources=[("Matching engine",match+"app/services/matching_engine.py"),("Cache tests",match+"tests/test_corpus_cache.py")]),
    "cartograph": dict(
        slug="review-fixtures", topic="CI reliability", title="Why a clean report can hide a failed parse",
        intro="Cartograph compares two revisions. An empty diagnostics list can describe a perfectly readable change and still leave a question about its history.",
        question="How narrow is the exception?",
        detail="The review helper runs from the trusted checkout and only modifies temporary copies. I checked what happens when a fixture changes, goes missing or has a symlinked parent. The original parser tests still use the corrupt inputs.",
        sections=[
            ("One change, two trees",
             "Suppose a pull request repairs a file the analyser could not read on the base branch. The proposed revision parses cleanly. Anyone reading only the top-level diagnostics might conclude that the comparison covered both trees completely.",
             "In the CLI output I reviewed, the top-level summary describes the after tree. Schema 1.5 provides separate parsing information for each side. I corrected the documentation and checked the four combinations of success and failure."),
            ("Why the bot kept warning",
             "Cartograph’s own parser tests include two deliberately malformed UTF-8 files. They were present in both revisions, so the review workflow kept warning about incomplete analysis even when a pull request touched unrelated code.",
             "I kept the narrow exception in the review workflow. It checks the exact path and bytes of known fixtures before omitting them from temporary copies. The actual parser keeps encountering those inputs in its tests."),
            ("Test a near miss",
             "A fixture with one changed byte is a different input. The helper must leave it available for analysis. A path through a symbolic link also stops cleanup. Neither case should silently inherit the exception.",
             "That is why I like a regression test for the nearest input that must fail a check. It shows where the exception ends, which is the hardest part of explaining a filter in code review.")
        ],
        example="Base fails, proposed revision parses\nInspect result.parsing.before\nThen compare result.parsing.after",
        sources=[("Merged change and checks","https://github.com/Rexy-5097/cartograph/pull/291")])
}

studies = [
    dict(slug="raft-elections", topic="Distributed systems",
         title="What a Raft voter has to remember",
         intro="A server grants a vote, crashes and restarts. Which two pieces of state keep it from helping elect two leaders in the same term?",
         sections=[
             ("A three-server thought experiment",
              "Imagine servers A, B and C in term 7. A votes for itself and receives a vote from B. That gives A the two votes it needs. Now B crashes and C asks it for a vote in the same term.",
              "If B has forgotten the first vote, it might also help C reach a majority. The two winning groups overlap at B. That overlap protects the election only if B remembers what it already did."),
             ("An ordering constraint in Rust",
              "In a Rust implementation, I’d make the storage boundary explicit in the vote handler. Check the term and the candidate’s log, update currentTerm and votedFor as required, persist the state, then send a positive reply.",
              "The critical test would interrupt the handler between the write and the reply. After a restart, a repeat request from A can receive the same answer. A request from C for term 7 must be denied."),
             ("Where timing helps",
              "If followers time out together, each may nominate itself and split the vote. Randomized election timeouts make a repeat collision less likely in the next term.",
              "I’d test the two properties separately. Force an exact tie to exercise another election. Then inject a restart to check that timing can never erase a vote already granted.")],
         example="Term 7   A + B → majority\nRestart  B reads its vote for A\nTerm 7   C asks B → denied",
         sources=[("Raft paper · Figure 2 and §5.2","https://raft.github.io/raft.pdf")]),
    dict(slug="storage-layout",topic="Databases",
         title="B-trees and LSM-trees under repeated writes",
         intro="If a product price changes ten times, how many versions might a database write, read or discard before the next customer sees it?",
         sections=[
             ("One key, many updates",
              "I find storage engines easier to reason about when I follow one key. Suppose a shop changes a price several times during a sale. A shopper wants the current value, but the engine also has to record updates durably and respect any active readers.",
              "In a B-tree index, a lookup follows ordered pages down to a leaf. The exact update work depends on the database and whether the changing value is indexed. A price change can be cheap for an index on a stable product ID."),
             ("Work that happens later",
              "In a LevelDB-style log-structured merge tree, writes enter a log and an in-memory table. The table eventually becomes a sorted file. A recent price can coexist with older versions in other files.",
              "Compaction merges overlapping ranges and can discard obsolete versions when safe. It also rewrites data. A short burst may look inexpensive if the measurement stops before that background work catches up."),
             ("A fair comparison",
              "I’d run a workload long enough to include several flushes and compactions, then repeat it with a different mix of reads and writes. Both runs need the same durability settings and memory budget.",
              "I’d record bytes written to storage per logical byte updated, the slowest one percent of reads and how long the backlog takes to drain. These measures make the ongoing cost visible.")],
         example="Workload A   update one price repeatedly\nWorkload B   update many different prices\nHold the total number of writes constant",
         sources=[("PostgreSQL B-tree implementation","https://www.postgresql.org/docs/current/btree.html"),("LevelDB implementation","https://github.com/google/leveldb/blob/main/doc/impl.md")]),
    dict(slug="node-under-load",topic="Performance",
         title="When a Node.js service slows down under load",
         intro="A rising heap graph can mean a leak, a queue of unfinished requests or the cost of a large response. I’d separate them with a load and recovery test.",
         sections=[
             ("Count what is still in flight",
              "A request can hold a database result, a transformed object and a serialized response at different points in its life. If a downstream dependency slows down, more requests can be alive at once. A heap chart alone cannot tell me which objects should already be gone.",
              "The catalogue work at Rinky Jewellers gave me a useful example of how much data a list route can carry. The following load test is a proposed experiment, separate from the measured response sizes."),
             ("Change one thing at a time",
              "I’d start with a fixed catalogue and record response bytes, in-flight requests, database time and end-to-end latency. Then I’d increase concurrency in steps while keeping the response shape unchanged.",
              "In another run I’d keep concurrency fixed and vary the payload. Node’s monitorEventLoopDelay gives a histogram of scheduling delay. I’d compare its upper percentiles with time spent serializing the response and with database timings."),
             ("Watch the recovery",
              "After traffic stops, I’d wait for in-flight requests to drain and compare heap usage after collection across several cycles. A baseline that keeps rising deserves a look at retained objects.",
              "If memory recovers but delay tracks response size, I’d profile serialization before increasing the heap limit. If database time grows first, I’d inspect the query and connection pool.")],
         example="Baseline → ramp load → hold → drain\nRepeat with a smaller payload\nCompare p99 latency and post-GC heap",
         sources=[("Node.js performance hooks","https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions"),("Rinky case study","work.html#rinky")]),
    dict(slug="api-benchmarks",topic="API design",
         title="How I’d compare gRPC and REST",
         intro="A benchmark can accidentally measure a new connection, a larger response or a cold server. I’d start by making the two calls do the same job.",
         sections=[
             ("Define a comparable request",
              "Consider a service that returns the top ten jobs for a candidate. To compare two API implementations I’d give them the same ranking function, input record, output fields and ordering. I’d check the returned job IDs and scores before looking at the timings.",
              "For the first experiment I’d compare a JSON HTTP endpoint with a unary gRPC call using Protocol Buffers. These are concrete implementations. REST itself does not prescribe JSON."),
             ("Separate cold and warm paths",
              "Creating a connection for one client and reusing an existing channel for the other gives the second client a head start. I’d measure the first call separately, then run both clients over reusable connections.",
              "A second experiment would serialize an already computed result without making a network call. If one encoding wins there but the full requests are nearly identical, the ranking computation may dominate the budget."),
             ("Choose for the caller",
              "I’d weigh client generation, browser support, debugging and how frequently the schema changes. A browser-facing service and an internal streaming service have different constraints.",
              "I’d report a latency distribution, payload bytes and CPU time at a stated concurrency. Until those measurements exist, there is no winner to announce.")],
         example="Same 10 results, same field set\nRun 1   first request\nRun 2   warm connections\nRun 3   encoding only",
         sources=[("gRPC performance guidance","https://grpc.io/docs/guides/performance/"),("EligiCore case study","work.html#eligicore")])
]
