# Creates the SharePoint list + document library used by the B-1 form.
# Requires PnP.PowerShell (PowerShell 7.4+):  Install-Module PnP.PowerShell -Scope CurrentUser
# Usage:  ./provision.ps1 -SiteUrl https://yourtenant.sharepoint.com/sites/B1Projects -ClientId <PnP app id>

param(
  [Parameter(Mandatory)] [string] $SiteUrl,
  [Parameter(Mandatory)] [string] $ClientId
)

Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

function Ensure-List($title, $template = 'GenericList') {
  if (-not (Get-PnPList -Identity $title -ErrorAction SilentlyContinue)) {
    New-PnPList -Title $title -Template $template -OnQuickLaunch | Out-Null
    Write-Host "Created $title"
  }
}

function Ensure-Field($list, $name, $type, $choices = $null) {
  if (Get-PnPField -List $list -Identity $name -ErrorAction SilentlyContinue) { return }
  if ($type -eq 'Choice') {
    Add-PnPField -List $list -DisplayName $name -InternalName $name -Type Choice -Choices $choices -AddToDefaultView | Out-Null
  } elseif ($type -eq 'Note') {
    Add-PnPFieldFromXml -List $list -FieldXml "<Field Type='Note' Name='$name' StaticName='$name' DisplayName='$name' NumLines='6' RichText='FALSE' UnlimitedLengthInDocumentLibrary='TRUE' />" | Out-Null
  } else {
    Add-PnPField -List $list -DisplayName $name -InternalName $name -Type $type -AddToDefaultView | Out-Null
  }
}

# ---------- B1 Projects: one item per B-1 / B-2 (Title = Project Name) ----------
$P = 'B1 Projects'
Ensure-List $P
@(
  # header
  @('ProjectNo','Text'), @('Company','Text'), @('Plant','Text'), @('PlantOther','Text'), @('PlantCode','Text'), @('ProjectType','Text'),
  @('CostCenter','Text'), @('FormDate','DateTime'), @('Urgent','Boolean'), @('ApprovalRequiredBy','DateTime'),
  # status & objectives
  @('CurrentStatus','Note'), @('Objectives','Note'), @('OperationsPIC','Text'), @('OperationsPICDate','DateTime'),
  @('EquipResidualValue','Number'), @('EquipYearsInService','Number'), @('EquipNewLife','Number'),
  # expected benefits
  @('BenefitCostCenter','Text'), @('BenefitPlant','Text'),
  @('QtyIncrease','Number'), @('QtyRemark','Text'), @('OffGradeFrom','Number'), @('OffGradeTo','Number'), @('QualityRemark','Text'),
  @('CostSavingsMonthly','Number'), @('SavingsRemark','Text'), @('OtherBenefits','Text'), @('OtherRemark','Text'), @('OperatingCostYearly','Number'),
  # estimated capital expense (Estimated Cost material/labor come from the B-2 lines)
  @('OverheadCost','Number'), @('OtherCostMaterial','Number'), @('OtherCostLabor','Number'), @('OtherCostOverhead','Number'),
  @('Budget','Number'), @('DepreciationYears','Number'),
  # classification & schedule
  @('AccountCode','Text'), @('TargetDate','DateTime'), @('ExecutingDept','Text'), @('ExecCostCenter','Text'), @('Remark','Note'),
  # B-2
  @('B2Subject','Text'), @('B2Lines','Note'), @('MocScreen','Note'), @('ReplacesEquipment','Boolean'), @('ManualProjectNo','Text'),
  # route / MOC review
  @('Step','Number'), @('SubmittedOn','DateTime'), @('WaitingSince','DateTime'), @('ApprovedOn','DateTime'), @('ReturnReason','Note'),
  @('SafetyStatus','Text'), @('SafetyComment','Note'), @('SafetyBy','Text'), @('SafetyAt','DateTime'),
  @('EnvStatus','Text'), @('EnvComment','Note'), @('EnvBy','Text'), @('EnvAt','DateTime'),
  @('OriginatorEmail','Text'), @('OriginatorName','Text')
) | ForEach-Object { Ensure-Field $P $_[0] $_[1] }
Ensure-Field $P 'Classification' 'Choice' @('Capitalization','Major Maintenance')
Set-PnPField -List $P -Identity 'Plant' -Values @{ Indexed = $true } | Out-Null
Set-PnPField -List $P -Identity 'Step' -Values @{ Indexed = $true } | Out-Null
Set-PnPField -List $P -Identity 'ProjectNo' -Values @{ Indexed = $true; EnforceUniqueValues = $true } | Out-Null

# ---------- B1 Approvals: audit trail (one row per submit / approve / release / return) ----------
$A = 'B1 Approvals'
Ensure-List $A
@(@('ProjectItemId','Number'), @('Step','Number'), @('Action','Text'), @('Role','Text'), @('ByName','Text'), @('ByEmail','Text'), @('Comment','Note')) |
  ForEach-Object { Ensure-Field $A $_[0] $_[1] }
Set-PnPField -List $A -Identity 'ProjectItemId' -Values @{ Indexed = $true } | Out-Null

# ---------- B1 Notifications: drives the bell in the portal; Power Automate mirrors new rows to email / Teams ----------
$N = 'B1 Notifications'
Ensure-List $N
@(@('ToRole','Text'), @('Plant','Text'), @('ToEmail','Text'), @('ProjectItemId','Number'), @('ProjectNo','Text'), @('Kind','Text'), @('IsRead','Boolean')) |
  ForEach-Object { Ensure-Field $N $_[0] $_[1] }

# ---------- B1 Documents: attachments, one folder per project number ----------
Ensure-List 'B1 Documents' 'DocumentLibrary'

Write-Host "Done."
Write-Host "Plant-level privacy: break inheritance on 'B1 Projects' items per plant (or use one folder per plant) so each plant's"
Write-Host "group can read only its own items, and give the Safety, Environmental, GM/VP, Division and Dr. Young groups read access to all."
