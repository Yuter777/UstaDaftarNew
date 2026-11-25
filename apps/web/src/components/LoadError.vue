<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import EmptyState from './ui/EmptyState.vue';
import BigButton from './ui/BigButton.vue';

defineEmits<{ retry: [] }>();
const { t } = useI18n();
</script>

<template>
  <EmptyState :icon="WifiOff" :title="t('errors.offline')">
    <BigButton variant="dark" size="md" @click="$emit('retry')">{{ t('common.retry') }}</BigButton>
  </EmptyState>
</template>
