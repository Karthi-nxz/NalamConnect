/**
 * Processing Pipeline
 * Orchestrates: Raw Collected Data → Cleaner → AI Processor → Database Sync
 */
const { cleanSchemes } = require("./cleaner");
const { processSchemesBatch } = require("./ai-processor");

/**
 * Run the full processing pipeline on a list of raw schemes.
 * @param {Array} rawSchemes - Raw schemes from collectors
 * @param {Object} options
 * @param {boolean} options.skipAI - Skip AI processing (faster, for daily checks)
 * @returns {Array} - Processed, ready-to-sync schemes
 */
async function runPipeline(rawSchemes, options = {}) {
  const { skipAI = false } = options;
  console.log(`\n⚙️  Pipeline: ${rawSchemes.length} schemes incoming...\n`);

  // Step 1: Clean
  console.log("📋 Step 1: Cleaning and normalizing...");
  const cleaned = cleanSchemes(rawSchemes);
  console.log(`   → ${cleaned.length} schemes after cleaning\n`);

  // Step 2: AI Processing
  let processed = cleaned;
  if (!skipAI) {
    console.log("🤖 Step 2: AI processing (eligibility extraction, classification)...");
    // Only process schemes that don't have structured eligibility yet
    const needsAI = cleaned.filter(
      (s) => !s.eligibility_structured || s.eligibility_structured === "{}"
    );
    const hasAI = cleaned.filter(
      (s) => s.eligibility_structured && s.eligibility_structured !== "{}"
    );

    console.log(`   → ${needsAI.length} need AI processing, ${hasAI.length} already have structured data`);

    if (needsAI.length > 0) {
      const aiProcessed = await processSchemesBatch(needsAI, 5);
      processed = [...aiProcessed, ...hasAI];
    }
    console.log(`   → AI processing complete\n`);
  } else {
    console.log("⏭️  Step 2: Skipping AI (skipAI=true)\n");
  }

  console.log(`✅ Pipeline complete: ${processed.length} schemes ready for sync\n`);
  return processed;
}

module.exports = { runPipeline };
