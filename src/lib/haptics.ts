// اهتزاز خفيف لما تعلّم على حاجة (لو الموبايل بيدعمه)
let label: HTMLLabelElement | null = null

export function haptic() {
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(10)
      return
    }
    // الآيفون (iOS 18 وبعده): الضغط على label بتاع checkbox من نوع switch بيعمل اهتزاز خفيف
    if (!label) {
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('switch', '')
      input.id = 'yomi-haptic'
      input.style.display = 'none'
      label = document.createElement('label')
      label.htmlFor = 'yomi-haptic'
      label.style.display = 'none'
      document.body.append(input, label)
    }
    label.click()
  } catch {
    /* مش مدعوم — مفيش مشكلة */
  }
}
