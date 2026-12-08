<script setup lang="ts">
import type { AiTopic } from '~/utils/data'

defineProps<{
  word: string
  aiTopics: AiTopic[]
  aiLoading: boolean
}>()

</script>

<template>
  <div class="bg-white border border-[#dbe4ef] rounded-[10px] shadow-[0_2px_10px_rgba(20,60,120,0.06)] overflow-hidden flex flex-col md:flex-1 md:min-h-0">
      <div class="flex items-center flex-shrink-0 bg-[#e6f0fb] text-[#134c9c] px-3.5 py-2.5 border-b border-[#c5dbf5]" style="border-left: 3px solid #1d6fd6">
        <span class="label-badge">分析</span>
        <span class="text-[13px] font-bold truncate">「{{ word }}」の議論</span>
      </div>
      <div class="overflow-y-auto md:flex-1 md:min-h-0">
        <div v-if="aiLoading" class="flex items-center justify-center min-h-[80px]">
          <span class="w-[22px] h-[22px] rounded-full border-2 border-[#1d6fd6]/30 border-t-[#1d6fd6] animate-spin block" />
        </div>
        <div v-else class="ai-body">
          <div v-for="(topic, ti) in aiTopics" :key="ti" :class="ti > 0 ? 'mt-4 pt-4 border-t border-[#dbe4ef]' : ''">
            <div class="topic-title">{{ topic.title }}</div>
            <p v-if="topic.body" class="topic-body">{{ topic.body }}</p>
          </div>
        </div>
      </div>
  </div>
</template>

<style scoped>
.label-badge {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: #1d6fd6;
  border-radius: 9999px;
  padding: 1px 8px;
  margin-right: 10px;
  flex-shrink: 0;
}

.ai-body {
  font-size: 14px;
  color: #1f2a37;
  padding: 12px 14px;
  line-height: 1.75;
}

.topic-title {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 6px;
  color: #1f2a37;
  border-left: 3px solid #1d6fd6;
  padding-left: 8px;
}

.topic-body {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.85;
}
</style>
