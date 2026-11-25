<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'dark' | 'dashed' | 'secondary';
    size?: 'lg' | 'md' | 'sm';
    block?: boolean;
    disabled?: boolean;
    type?: 'button' | 'submit';
  }>(),
  { variant: 'primary', size: 'lg', block: true, disabled: false, type: 'button' },
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="inline-flex items-center justify-center gap-2.5 font-bold transition-[transform,opacity] select-none active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
    :class="[
      block ? 'w-full' : '',
      {
        'h-[58px] rounded-[16px] px-6 text-[19px]': size === 'lg',
        'h-[48px] rounded-[12px] px-5 text-[17px]': size === 'md',
        'h-[44px] rounded-[10px] px-4 text-[15px]': size === 'sm',
      },
      {
        'bg-accent text-white': variant === 'primary',
        'bg-ink text-white': variant === 'dark',
        'border-2 border-dashed border-accent bg-transparent text-accent': variant === 'dashed',
        'border border-line-strong bg-surface text-ink': variant === 'secondary',
      },
    ]"
  >
    <slot />
  </button>
</template>
