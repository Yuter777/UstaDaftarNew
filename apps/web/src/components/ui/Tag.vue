<script setup lang="ts">
import type { RoleTag } from '@usta/core';
import { useI18n } from 'vue-i18n';

defineProps<{ role: RoleTag }>();
const { t } = useI18n();
</script>

<template>
  <span
    class="inline-flex h-[22px] shrink-0 items-center rounded-full px-2 text-[13px] leading-none font-bold"
    :class="role === 'usta' ? 'bg-ink text-white' : 'bg-chip text-ink'"
  >
    {{ t(`role.${role}`) }}
  </span>
</template>
