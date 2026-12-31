const $=(selector,root=document)=>root.querySelector(selector);

export function bindGraduationFilters(root){
const applyGraduationFilters=()=>{const student=$("#graduation-student-filter",root)?.value||"all",modality=$("#graduation-modality-filter",root)?.value||"all";root.querySelectorAll(".graduation-row").forEach(row=>row.classList.toggle("hidden",(student!=="all"&&row.dataset.student!==student)||(modality!=="all"&&row.dataset.modality!==modality)));};
 $("#graduation-student-filter",root)?.addEventListener("change",applyGraduationFilters);$("#graduation-modality-filter",root)?.addEventListener("change",applyGraduationFilters);
}
