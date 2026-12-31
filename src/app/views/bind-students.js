const $=(selector,root=document)=>root.querySelector(selector);

export function bindStudentFilters(root){
const applyStudentFilters=()=>{const query=$("#student-search",root)?.value.toLowerCase()||"",modality=$("#student-modality-filter",root)?.value||"all",enrollment=$("#student-enrollment-filter",root)?.value||"active";root.querySelectorAll(".list-row[data-name]").forEach(row=>row.classList.toggle("hidden",!row.dataset.name.includes(query)||(modality!=="all"&&!row.dataset.modalities.split("|").includes(modality))||(enrollment!=="all"&&row.dataset.status!==enrollment)));};
 $("#student-search",root)?.addEventListener("input",applyStudentFilters);$("#student-modality-filter",root)?.addEventListener("change",applyStudentFilters);$("#student-enrollment-filter",root)?.addEventListener("change",applyStudentFilters);applyStudentFilters();
}
