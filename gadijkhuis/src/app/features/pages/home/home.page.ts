import { Component } from '@angular/core';
import { HeaderComponent } from "../../contentblocks/contentblock-header/header.component";
import { SideContentComponent } from "../../layout/side-content/side-content.component";
import { ContentblockAboutComponent } from "../../contentblocks/contentblock-about/contentblock-about.component";
import { ContentblockSkillsComponent } from "../../contentblocks/contentblock-skills/contentblock-skills.component";
import { ContentblockProjectsComponent } from "../../contentblocks/contentblock-projects/contentblock-projects.component";
import { ContentblockFooterComponent } from "../../contentblocks/contentblock-footer/contentblock-footer.component";

@Component({
  selector: 'app-home-page',
  imports: [HeaderComponent, SideContentComponent, ContentblockAboutComponent, ContentblockSkillsComponent, ContentblockProjectsComponent, ContentblockFooterComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {

}
